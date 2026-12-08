"""Cross-retailer benchmarks: the network effect of the platform.

Each opted-in tenant contributes a handful of aggregate metrics per period, computed inside its own
warehouse. A metric is published only when at least MIN_TENANTS retailers contributed to it, and only as
cohort statistics (median and quartiles), so no single retailer's figure can be read or inferred.
"""
from __future__ import annotations

from .control import connect as control
from .tenancy import connect, get_tenant

MIN_TENANTS = 3

METRICS_SQL = """
with t as (select * from core.transaction where txn_date between ? and ?),
l as (select * from core.transaction_line where txn_date between ? and ? and is_merch)
select 'discount_rate' metric, 'all' dim, -sum(discount) / nullif(sum(gross), 0) value from t
union all select 'avg_basket', 'all', sum(net) / nullif(count(*) filter (where net > 0), 0) from t
union all select 'card_ticket_share', 'all', count(card_pid)::double / nullif(count(*), 0) from t
union all select 'eshop_share', 'all', sum(net) filter (where store_code in (select store_code from core.store where channel = 'e-shop')) / nullif(sum(net), 0) from t
union all select 'category_share', coalesce(nullif(axe, ''), '?'), sum(amount_ttc) / nullif((select sum(amount_ttc) from l), 0) from l group by 2
union all select 'category_discount_rate', coalesce(nullif(axe, ''), '?'), -sum(amount_ttc) filter (where line_type = 'discount') / nullif(sum(amount_ttc) filter (where line_type = 'sale'), 0) from l group by 2
"""


def contribute(tid: str, period: str, date_from: str, date_to: str) -> int:
    t = get_tenant(tid)
    if not t.benchmark_opt_in:
        raise PermissionError(f"tenant {tid} has not opted in to benchmarks")
    con = connect(tid, read_only=True)
    rows = [r for r in con.execute(METRICS_SQL, [date_from, date_to] * 2).fetchall() if r[2] is not None]
    con.close()
    c = control()
    c.execute("delete from benchmark_contribution where tenant = ? and period = ?", [tid, period])
    c.executemany("insert into benchmark_contribution(tenant, period, metric, dim, value) values (?,?,?,?,?)", [[tid, period, *r] for r in rows])
    c.close()
    return len(rows)


def cohort(period: str, for_tenant: str | None = None) -> list[dict]:
    """Published cohort figures. With for_tenant, also that tenant's own value (and nobody else's)."""
    c = control()
    rows = c.execute("""select metric, dim, count(distinct tenant) n, median(value), quantile_cont(value, 0.25), quantile_cont(value, 0.75),
        max(value) filter (where tenant = ?) own from benchmark_contribution where period = ? group by 1, 2
        having count(distinct tenant) >= ? order by 1, 2""", [for_tenant, period, MIN_TENANTS]).fetchall()
    c.close()
    return [dict(metric=r[0], dim=r[1], retailers=r[2], median=r[3], p25=r[4], p75=r[5], **({"own": r[6]} if for_tenant else {})) for r in rows]
