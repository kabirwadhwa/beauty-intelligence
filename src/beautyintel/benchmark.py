"""Cross-retailer benchmarks: the network effect of the platform.

Each opted-in tenant contributes a handful of aggregate metrics per period, computed inside its own
warehouse. A metric is published only when at least MIN_TENANTS retailers contributed to it, and only as
cohort statistics (median and quartiles), so no single retailer's figure can be read or inferred.
"""
from __future__ import annotations

import statistics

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
    with control() as c:
        c.execute("delete from benchmark_contribution where tenant = ? and period = ?", [tid, period])
        c.executemany("insert into benchmark_contribution(tenant, period, metric, dim, value) values (?,?,?,?,?)", [[tid, period, *r] for r in rows])
    return len(rows)


def cohort(period: str, for_tenant: str | None = None) -> list[dict]:
    """Published cohort figures. With for_tenant, also that tenant's own value (and nobody else's)."""
    with control() as c:
        rows = c.execute("select metric, dim, tenant, value from benchmark_contribution where period = ? order by metric, dim", [period]).fetchall()
    groups: dict[tuple[str, str], dict[str, float]] = {}
    for r in rows:
        groups.setdefault((r["metric"], r["dim"]), {})[r["tenant"]] = r["value"]
    out = []
    for (metric, dim), by in groups.items():
        if len(by) < MIN_TENANTS:
            continue
        p25, median, p75 = statistics.quantiles(by.values(), n=4, method="inclusive")
        out.append(dict(metric=metric, dim=dim, retailers=len(by), median=median, p25=p25, p75=p75, **({"own": by.get(for_tenant)} if for_tenant else {})))
    return out
