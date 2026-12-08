"""CRM customer export (CSV). Default mapping is Insider's export; other CRMs pass a column mapping."""
from __future__ import annotations
from pathlib import Path

from . import ValidationError, log_load, require_columns

INSIDER = {"crm_user_id": "Insider Id", "crm_customer_id": "Customer Id", "web_uuid": "UUID", "card": "Card Number",
           "rfm_status": "Rfm Score Asw", "preferred_store": "Preferred Store Id"}


def load(con, path: str | Path, mapping: dict | None = None) -> dict:
    m = mapping or INSIDER
    path = str(path)
    head = [r[0] for r in con.execute("describe select * from read_csv(?, header=true, all_varchar=true) limit 0", [path]).fetchall()]
    require_columns(head, [m["card"]], Path(path).name)
    q = lambda k: f'nullif(trim("{m[k]}"),\'\')' if m.get(k) in head else "null"
    con.execute("begin")
    try:
        con.execute(f"""create or replace table raw.crm_customer as select {q('crm_user_id')} crm_user_id, {q('crm_customer_id')} crm_customer_id,
            {q('web_uuid')} web_uuid, pid({q('card')}) card_pid, upper({q('rfm_status')}) rfm_status,
            try_cast({q('preferred_store')} as int) preferred_store, current_date loaded_on from read_csv(?, header=true, all_varchar=true)""", [path])
        n, nc = con.execute("select count(*), count(card_pid) from raw.crm_customer").fetchone()
        if n == 0:
            raise ValidationError("customer file is empty")
        log_load(con, "crm_customer", "current", path, n, f"{nc} with card")
        con.execute("commit")
    except Exception:
        con.execute("rollback")
        raise
    return {"customers": n, "with_card": nc}
