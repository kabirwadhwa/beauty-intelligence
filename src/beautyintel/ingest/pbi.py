"""Daily sales extracts (.xlsx, one row per ticket line over one or more sheets, Excel serial dates)."""
from __future__ import annotations
import datetime as dt
import html
import multiprocessing
import re
import tempfile
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pyarrow as pa
from python_calamine import CalamineWorkbook

from . import ValidationError, log_load, require_columns

COLS = ["GlobalTxnId", "Card Number", "MAGASIN_CODE", "PRODUIT_ID_RETEK", "PRODUIT_LIB", "MARQUE_NOM", "AXE_nom", "CLASS_NAME",
        "Quantity", "Amount", "PromotionFlag", "Diffusion", "DAY_DT", "PROMO_ID", "PROM_DESC", "Code Marque Deps"]


# A month of tills is several GB of sheet XML: too much to hold in memory, and the spreadsheet library fails on it
STREAM_ABOVE = 200 * 2 ** 20
CHUNK = 2 ** 24
CELL = re.compile(rb'<c r="([A-Z]+)\d+"([^>]*?)(?:/>|>(?:<v>([^<]*)</v>|<is>(.*?)</is>)?</c>)')


def _num(v):
    if v is None or v == "":
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _int(v):
    x = _num(v)
    return int(x) if x is not None else None


def _day(v):
    if isinstance(v, dt.datetime):
        return v.date()
    if isinstance(v, dt.date):
        return v
    x = _num(v)
    return dt.date(1899, 12, 30) + dt.timedelta(days=int(x)) if x else None


def _card(v):
    if v in (None, ""):
        return None
    return str(int(v)) if isinstance(v, float) else str(v).strip()


def _str(v):
    return None if v in (None, "") else str(v).strip()


def _table(body: list, head: list[str]) -> pa.Table:
    ix = {k: head.index(k) for k in COLS}
    col = lambda k, f: [f(r[ix[k]]) for r in body]
    return pa.table({"ticket_id": pa.array(col("GlobalTxnId", _int), pa.int64()), "card": pa.array(col("Card Number", _card), pa.string()),
                     "store_code": pa.array(col("MAGASIN_CODE", _int), pa.int64()), "retek_id": pa.array(col("PRODUIT_ID_RETEK", _int), pa.int64()),
                     "qty": pa.array(col("Quantity", _num), pa.float64()), "amount_ttc": pa.array(col("Amount", _num), pa.float64()),
                     "txn_date": pa.array(col("DAY_DT", _day), pa.date32()), "promo_id": pa.array(col("PROMO_ID", _int), pa.int64()),
                     "promo_desc": pa.array(col("PROM_DESC", _str), pa.string()), "promo_flag": pa.array(col("PromotionFlag", _int), pa.int64()),
                     "designation": pa.array(col("PRODUIT_LIB", _str), pa.string()), "brand": pa.array(col("MARQUE_NOM", _str), pa.string()),
                     "brand_code": pa.array(col("Code Marque Deps", _int), pa.int64()), "diffusion": pa.array(col("Diffusion", _str), pa.string()),
                     "axe": pa.array(col("AXE_nom", _str), pa.string()), "famille": pa.array(col("CLASS_NAME", _str), pa.string())})


def _text(xml: str) -> str:
    if "<" in xml:
        xml = "".join(re.findall(r"<t[^>]*>([^<]*)</t>", xml))
    return re.sub(r"[\t\r\n]+", " ", html.unescape(xml) if "&" in xml else xml).strip()


def _strings(path: str) -> list[str]:
    with zipfile.ZipFile(path) as z:
        if "xl/sharedStrings.xml" not in z.namelist():
            return []
        xml = z.read("xl/sharedStrings.xml").decode("utf-8")
    return [_text(si) for si in re.findall(r"<si>(.*?)</si>", xml, re.S)]


def _sheets(path: str) -> list[tuple[str, str]]:
    """(name, file inside the workbook) in tab order."""
    with zipfile.ZipFile(path) as z:
        rels = {re.search(r'Id="([^"]+)"', r)[1]: re.search(r'Target="([^"]+)"', r)[1] for r in re.findall(r"<Relationship [^>]*>", z.read("xl/_rels/workbook.xml.rels").decode("utf-8"))}
        tabs = re.findall(r"<sheet [^>]*>", z.read("xl/workbook.xml").decode("utf-8"))
    target = lambda t: rels[re.search(r'r:id="([^"]+)"', t)[1]].lstrip("/")
    return [(html.unescape(re.search(r'name="([^"]*)"', t)[1]), target(t) if target(t).startswith("xl/") else "xl/" + target(t)) for t in tabs]


def _rows(path: str, member: str, strings: list[str]):
    """Each row of a sheet as {column letter: text}, read in pieces."""
    with zipfile.ZipFile(path) as z, z.open(member) as f:
        buf = b""
        while True:
            piece = f.read(CHUNK)
            rows = (buf + piece).split(b"</row>")
            buf = rows.pop()
            for r in rows:
                yield {c.decode(): strings[int(v)] if b't="s"' in a else _text((v or inline).decode()) for c, a, v, inline in CELL.findall(r) if v or inline}
            if not piece:
                return


def _to_tsv(job) -> tuple[int, int]:
    """One sheet written as tab-separated text. Returns the rows written, and the rows that hold data but no ticket number."""
    path, member, letters, out, strings = job
    n = odd = 0
    with open(out, "w", encoding="utf-8", newline="") as f:
        for r in _rows(path, member, strings):
            if _num(r.get(letters[0])) is None:
                odd += bool(r); continue
            f.write("\t".join([r.get(c, "") for c in letters]) + "\n"); n += 1
    return n, odd


def _stream(con, path: Path, batch: str) -> list[str]:
    """Insert a large workbook, its sheets read side by side. Returns the names of the sheets left out."""
    tabs, strings = _sheets(str(path)), _strings(str(path))
    first = lambda member: next(_rows(str(path), member, strings), {})
    head = {v.strip(): c for c, v in first(tabs[0][1]).items()}
    require_columns(list(head), COLS, path.name)
    letters = [head[c] for c in COLS]
    use = [t for i, t in enumerate(tabs) if i == 0 or _num(first(t[1]).get(letters[0])) is not None or first(t[1]).get(letters[0]) == COLS[0]]
    with tempfile.TemporaryDirectory(prefix="bi-") as tmp:   # readable by this user only, and removed at the end
        jobs = [(str(path), m, letters, f"{tmp}/{i}.tsv", strings) for i, (_, m) in enumerate(use)]
        with ProcessPoolExecutor(min(4, len(jobs)), multiprocessing.get_context("spawn")) as pool:
            done = list(pool.map(_to_tsv, jobs))
        if sum(odd for _, odd in done) > 10:   # the header and the totals under the table are expected, more is not
            raise ValidationError(f"{path.name}: {sum(odd for _, odd in done)} rows have no ticket number")
        num = lambda c: f"""try_cast("{c}" as double)"""
        txt = lambda c: f"""nullif(trim("{c}"), '')"""
        got = con.execute(f"""insert into raw.pbi_line select ?, {num("GlobalTxnId")}::bigint, pid({txt("Card Number")}), {num("MAGASIN_CODE")}::int, {num("PRODUIT_ID_RETEK")}::bigint,
            {num("Quantity")}, {num("Amount")}, date '1899-12-30' + floor({num("DAY_DT")})::int, {num("PROMO_ID")}::int, {txt("PROM_DESC")}, {num("PromotionFlag")}::int,
            {txt("PRODUIT_LIB")}, {txt("MARQUE_NOM")}, {num("Code Marque Deps")}::int, {txt("Diffusion")}, {txt("AXE_nom")}, {txt("CLASS_NAME")}
            from read_csv(?, delim='\t', header=false, all_varchar=true, quote='', escape='', names=?)""", [batch, [j[3] for j in jobs], COLS]).fetchone()[0]
        if got != sum(n for n, _ in done):
            raise ValidationError(f"{path.name}: {got} lines inserted, {sum(n for n, _ in done)} read")
    return [t[0] for t in tabs if t not in use]


def _small(con, path: Path, batch: str) -> list[str]:
    book, ignored, head = CalamineWorkbook.from_path(str(path)), [], []
    for i, name in enumerate(book.sheet_names):   # a long extract runs on over several sheets, with the header on the first only
        rows = book.get_sheet_by_index(i).to_python()
        if i == 0:
            if not rows:
                raise ValidationError(f"{path.name}: empty sheet")
            head = [str(x).strip() for x in rows[0]]
            require_columns(head, COLS, path.name)
        elif not rows or len(rows[0]) != len(head):
            ignored.append(name); continue
        con.register("_pbi", _table(rows[1:] if [str(x).strip() for x in rows[0]] == head else rows, head))
        con.execute("""insert into raw.pbi_line select ?, ticket_id, pid(card), store_code, retek_id, qty, amount_ttc, txn_date, promo_id, promo_desc,
            promo_flag, designation, brand, brand_code, diffusion, axe, famille from _pbi where ticket_id is not null""", [batch])
        con.unregister("_pbi")
    return ignored


def load(con, path: str | Path, batch: str | None = None) -> dict:
    path = Path(path)
    batch = batch or path.name
    con.execute("""create table if not exists raw.pbi_line(batch varchar, ticket_id bigint, card_pid varchar, store_code int, retek_id bigint,
        qty double, amount_ttc double, txn_date date, promo_id int, promo_desc varchar, promo_flag int, designation varchar, brand varchar,
        brand_code int, diffusion varchar, axe varchar, famille varchar)""")
    con.execute("begin")
    try:
        con.execute("delete from raw.pbi_line where batch=?", [batch])
        ignored = (_stream if path.stat().st_size > STREAM_ABOVE else _small)(con, path, batch)
        n, d0, d1, nd = con.execute("select count(*), min(txn_date), max(txn_date), count(*) filter (where txn_date is null) from raw.pbi_line where batch=?", [batch]).fetchone()
        if n == 0:
            raise ValidationError(f"{path.name}: no rows parsed")
        if nd:
            raise ValidationError(f"{path.name}: {nd} lines without a date")
        log_load(con, "pbi_line", batch, path, n, f"{d0}..{d1}")
        con.execute("commit")
    except Exception:
        con.execute("rollback")
        raise
    return {"lines": n, "from": str(d0), "to": str(d1), "ignored_sheets": ignored}
