"""The serving file: what the API reads.

`bi run` rebuilds the warehouse, which locks it for a while and holds customer-level rows. The API must neither
wait for that lock nor be able to reach those rows. So each run publishes a small second database with aggregates
and product data only, written next to the live one and swapped in with an atomic rename: readers see the old
version or the new one, never a half-written file.
"""
from __future__ import annotations
import os
from pathlib import Path

import duckdb

from .tenancy import warehouse_path

TABLES = {
    "meta": "select as_of, campaign_key campaign, built_at from core.run_meta",
    "counts": """select (select count(*) from core.customer) customers, (select count(*) from core.customer where in_crm) customers_crm,
        (select count(*) from core.variant) variants, (select count(*) from core.variant_usage) variants_with_clock,
        (select count(*) from core.transaction) transactions, (select count(*) from core.transaction_line) lines""",
    "model_quality": "select * from core.model_quality",
    "load_log": "select kind, batch, file, rows, note, loaded_at from ops.load_log",
    "audience_cube": """select action, rfm_status, channel, top_brand, top_axe, grp, reachable, band, count(*) n, sum(past_value) past_value, sum(score) expected
        from core.recommendation group by all""",
    "product": """select v.retek_id, v.designation, v.brand, v.axe, v.famille, v.size_value, v.size_unit, v.is_set, u.usage_days, u.usage_source, v.units, v.net
        from core.variant v left join core.variant_usage u using (retek_id) where v.is_merch""",
    "daily": """select t.txn_date, s.channel, count(*) tickets, count(t.card_pid) card_tickets, round(sum(t.gross), 2) gross, round(sum(t.discount), 2) discount,
        round(sum(t.net), 2) net, count(distinct t.store_code) stores from core.transaction t join core.store s using (store_code) group by all""",
    "brand_daily": """select txn_date, brand, sum(amount_ttc) filter (where line_type = 'sale') gross, sum(amount_ttc) filter (where line_type = 'discount') discount,
        sum(amount_ttc) net from core.transaction_line where is_merch group by all""",
}


def serving_path(tid: str) -> Path:
    return warehouse_path(tid).with_name("serving.duckdb")


def publish(con: duckdb.DuckDBPyConnection, tid: str) -> Path:
    """Write the serving file from an open warehouse connection and swap it in."""
    live = serving_path(tid)
    tmp = live.with_name(f"serving.{os.getpid()}.tmp")
    tmp.unlink(missing_ok=True)
    quoted = str(tmp).replace("'", "''")
    con.execute(f"attach '{quoted}' as serve")
    try:
        for name, sql in TABLES.items():
            con.execute(f"create table serve.{name} as {sql}")
        con.execute("detach serve")
        os.replace(tmp, live)
    except Exception:
        try:
            con.execute("detach serve")
        except duckdb.Error:
            pass
        tmp.unlink(missing_ok=True)
        raise
    return live


def connect(tid: str) -> duckdb.DuckDBPyConnection:
    p = serving_path(tid)
    if not p.exists():
        raise FileNotFoundError(f"tenant {tid} has nothing published yet")
    return duckdb.connect(str(p), read_only=True)
