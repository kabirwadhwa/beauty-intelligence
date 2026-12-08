"""Back-office till extracts: Detail.csv (one row per ticket line) + Rapport IT.csv (one row per promotion per
ticket, the only source of dates). Format: quoted CSV, numbers with thousands separators, negative values with
a leading space, 2-3 preamble lines and a 2-row footer."""
from __future__ import annotations
from pathlib import Path

from . import ValidationError, log_load, require_columns

DETAIL_COLS = ["N° de Ticket", "Card Number", "N° de ligne du ticket", "Magasin Code", "Id Retek", "Designation Produit", "Marque",
               "Code Marque Deps", "Diffusion", "Axe", "Famille", "Vente en volume", "Ventes au PVTTC Constaté", "Promotionflag"]
RAPPORT_COLS = ["Date Transac", "AAAASS", "Magasin Code", "Globaltxnid", "Promo Id", "Prom Desc", "Montant"]


def _num(c: str) -> str:
    return f"try_cast(replace(trim({c}),',','') as double)"


def _header(con, path: str, skip: int) -> list[str]:
    return [r[0] for r in con.execute(f"describe select * from read_csv(?, skip={skip}, header=true, all_varchar=true) limit 0", [path]).fetchall()]


def load(con, detail: str | Path, rapport: str | Path, batch: str) -> dict:
    detail, rapport = str(detail), str(rapport)
    require_columns(_header(con, detail, 2), DETAIL_COLS, "Detail.csv")
    require_columns(_header(con, rapport, 3), RAPPORT_COLS, "Rapport IT.csv")
    con.execute("""create table if not exists raw.asw_detail(batch varchar, ticket_id bigint, card_pid varchar, line_no int, store_code int,
        retek_id bigint, designation varchar, brand varchar, brand_code int, diffusion varchar, axe varchar, famille varchar,
        qty double, amount_ttc double, promo_flag int)""")
    con.execute("""create table if not exists raw.asw_ticket_promo(batch varchar, txn_date date, retail_week int, store_code int,
        ticket_id bigint, promo_id int, promo_desc varchar, amount double)""")
    con.execute("begin")
    try:
        for t in ("asw_detail", "asw_ticket_promo"):
            con.execute(f"delete from raw.{t} where batch=?", [batch])
        N = _num
        con.execute(f"""insert into raw.asw_detail select ?, {N('"N° de Ticket"')}::bigint, pid("Card Number"), {N('"N° de ligne du ticket"')}::int,
            {N('"Magasin Code"')}::int, {N('"Id Retek"')}::bigint, trim("Designation Produit"), trim("Marque"), {N('"Code Marque Deps"')}::int,
            trim("Diffusion"), trim("Axe"), trim("Famille"), {N('"Vente en volume"')}, {N('"Ventes au PVTTC Constaté"')}, {N('"Promotionflag"')}::int
            from read_csv(?, skip=2, header=true, all_varchar=true) where {N('"N° de Ticket"')} is not null
            and {N('"Id Retek"')} is not null and trim(coalesce("N° de ligne du ticket", '')) <> ''""", [batch, detail])
        con.execute(f"""insert into raw.asw_ticket_promo select ?, strptime(trim("Date Transac"),'%m/%d/%y')::date, {N('AAAASS')}::int,
            {N('"Magasin Code"')}::int, {N('Globaltxnid')}::bigint, {N('"Promo Id"')}::int, trim("Prom Desc"), {N('Montant')}
            from read_csv(?, skip=3, header=true, all_varchar=true) where {N('Globaltxnid')} is not null and "Date Transac" like '%/%'""", [batch, rapport])
        d = con.execute("select count(*), count(distinct ticket_id) from raw.asw_detail where batch=?", [batch]).fetchone()
        p = con.execute("select count(*) from raw.asw_ticket_promo where batch=?", [batch]).fetchone()[0]
        undated = con.execute("""select count(distinct ticket_id) from raw.asw_detail d where batch=? and not exists
            (select 1 from raw.asw_ticket_promo p where p.ticket_id=d.ticket_id)""", [batch]).fetchone()[0]
        if d[0] == 0 or p == 0:
            raise ValidationError(f"batch {batch}: no rows parsed (detail={d[0]}, rapport={p})")
        if undated > 0.01 * d[1]:
            raise ValidationError(f"batch {batch}: {undated} of {d[1]} tickets have no date in Rapport IT")
        log_load(con, "asw_detail", batch, detail, d[0], f"{d[1]} tickets, {undated} undated")
        log_load(con, "asw_ticket_promo", batch, rapport, p)
        con.execute("commit")
    except Exception:
        con.execute("rollback")
        raise
    return {"lines": d[0], "tickets": d[1], "promo_rows": p, "undated_tickets": undated}
