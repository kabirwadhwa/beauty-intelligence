"""Paid media (ops.media_daily) and CRM campaign results (ops.campaign_result), both loaded from exports."""
from __future__ import annotations

from . import rows


def build(con) -> dict | None:
    media = {'daily': [], 'campaigns': [], 'files': [], 'crm': [], 'crm_years': [], 'crm_monthly': [], 'crm_tests': 0}
    has = lambda t: con.execute("select count(*) from information_schema.tables where table_schema='ops' and table_name=?", [t]).fetchone()[0] > 0
    if has('media_daily'):
        media['daily'] = rows(con, "select platform p, day::varchar d, sum(spend) spend, sum(impressions) imp, sum(clicks) clk, sum(conversions) conv, sum(revenue) rev, sum(sessions) ses from ops.media_daily where day is not null group by all order by d")
        media['campaigns'] = rows(con, "select platform p, campaign, min(day)::varchar d0, max(day)::varchar d1, sum(spend) spend, sum(impressions) imp, sum(clicks) clk, sum(conversions) conv, sum(revenue) rev, sum(sessions) ses from ops.media_daily group by all order by coalesce(sum(spend), 0) desc, coalesce(sum(sessions), 0) desc limit 200")
        media['files'] = rows(con, "select file, platform p, count(*) rows, min(day)::varchar d0, max(day)::varchar d1, max(loaded_at)::varchar loaded from ops.media_daily group by all order by loaded desc")
    if has('campaign_result'):
        T = "(regexp_matches(lower(coalesce(name,'') || ' ' || coalesce(tags,'')), 'test') or coalesce(sent, 0) < 100)"
        base = f"from ops.campaign_result where name <> 'Overall' and not {T}"
        media['crm_tests'] = con.execute(f"select count(*) from ops.campaign_result where {T}").fetchone()[0]
        media['crm_years'] = rows(con, f"""select channel ch, year(period_from) y, count(*) n, sum(sent) sent, sum(delivered) dlv, sum(opens) opens, sum(clicks) clk,
            sum(conversions) conv, sum(revenue) rev, sum(unsubscribes) unsub, max(period_from)::varchar last {base} group by all order by 1, 2""")
        media['crm_monthly'] = rows(con, f"select channel ch, strftime(period_from, '%Y-%m') m, sum(sent) sent, sum(conversions) conv, sum(revenue) rev {base} group by all order by 2, 1")
        media['crm'] = rows(con, f"""select channel ch, campaign_id id, name, subject, period_from::varchar d, sent, delivered dlv, opens, clicks clk, conversions conv,
            revenue rev, unsubscribes unsub {base} order by period_from desc""")
    return media if media['daily'] or media['crm'] else None   # nothing loaded: keep the app's previous file
