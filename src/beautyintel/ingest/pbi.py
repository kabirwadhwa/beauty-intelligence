"""Daily sales extracts (.xlsx, one sheet, one row per ticket line, Excel serial dates)."""
from __future__ import annotations
import datetime as dt
from pathlib import Path

import pyarrow as pa
from python_calamine import CalamineWorkbook

from . import ValidationError, log_load, require_columns

COLS = ["GlobalTxnId", "Card Number", "MAGASIN_CODE", "PRODUIT_ID_RETEK", "PRODUIT_LIB", "MARQUE_NOM", "AXE_nom", "CLASS_NAME",
        "Quantity", "Amount", "PromotionFlag", "Diffusion", "DAY_DT", "PROMO_ID", "PROM_DESC", "Code Marque Deps"]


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


def load(con, path: str | Path, batch: str | None = None) -> dict:
    path = Path(path)
    batch = batch or path.name
    rows = CalamineWorkbook.from_path(str(path)).get_sheet_by_index(0).to_python()
    if not rows:
        raise ValidationError(f"{path.name}: empty sheet")
    head = [str(x).strip() for x in rows[0]]
    require_columns(head, COLS, path.name)
    ix = {k: head.index(k) for k in COLS}
    body = rows[1:]
    col = lambda k, f: [f(r[ix[k]]) for r in body]
    t = pa.table({"ticket_id": col("GlobalTxnId", _int), "card": col("Card Number", _card), "store_code": col("MAGASIN_CODE", _int),
                  "retek_id": col("PRODUIT_ID_RETEK", _int), "qty": col("Quantity", _num), "amount_ttc": col("Amount", _num),
                  "txn_date": col("DAY_DT", _day), "promo_id": col("PROMO_ID", _int), "promo_desc": col("PROM_DESC", _str),
                  "promo_flag": col("PromotionFlag", _int), "designation": col("PRODUIT_LIB", _str), "brand": col("MARQUE_NOM", _str),
                  "brand_code": col("Code Marque Deps", _int), "diffusion": col("Diffusion", _str), "axe": col("AXE_nom", _str),
                  "famille": col("CLASS_NAME", _str)})
    con.execute("""create table if not exists raw.pbi_line(batch varchar, ticket_id bigint, card_pid varchar, store_code int, retek_id bigint,
        qty double, amount_ttc double, txn_date date, promo_id int, promo_desc varchar, promo_flag int, designation varchar, brand varchar,
        brand_code int, diffusion varchar, axe varchar, famille varchar)""")
    con.register("_pbi", t)
    con.execute("begin")
    try:
        con.execute("delete from raw.pbi_line where batch=?", [batch])
        con.execute("""insert into raw.pbi_line select ?, ticket_id, pid(card), store_code, retek_id, qty, amount_ttc, txn_date, promo_id, promo_desc,
            promo_flag, designation, brand, brand_code, diffusion, axe, famille from _pbi where ticket_id is not null""", [batch])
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
    finally:
        con.unregister("_pbi")
    return {"lines": n, "from": str(d0), "to": str(d1)}
