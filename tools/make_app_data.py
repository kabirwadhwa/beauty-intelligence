"""Aggregates for the web app, from one tenant's warehouse. Usage: python tools/make_app_data.py TENANT OUT_DIR. No customer ids leave the warehouse."""
import duckdb, json
import sys, os
from beautyintel.tenancy import connect
T = sys.argv[1] if len(sys.argv) > 1 else 'mrn'; OUT = (sys.argv[2] if len(sys.argv) > 2 else 'app/data').rstrip('/') + '/'
os.makedirs(OUT, exist_ok=True); c = connect(T, read_only=True)
def q(s):
    r = c.execute(s); cols = [d[0] for d in r.description]
    def cv(v):
        if v is None or isinstance(v, (int, str, bool)): return v
        if isinstance(v, float): return round(v, 2)
        try: return round(float(v), 2)
        except Exception: return str(v)
    return [dict(zip(cols, map(cv, x))) for x in r.fetchall()]
def dump(name, obj): json.dump(obj, open(OUT + name, 'w'), separators=(',', ':'))
asof = str(c.execute(f"select as_of from core.run_meta").fetchone()[0])
OPEN = f"(select store_code from core.store where channel = 'store' and last_seen >= date '{asof}' - 14)"
# Overview
dump('overview.json', {'as_of': asof,
  'model': q(f"""select * from (values ('customers', (select count(*) from core.customer)), ('customers_crm', (select count(*) from core.customer where in_crm)),
     ('identity_links', (select count(*) from core.identity_link)), ('variants', (select count(*) from core.variant)),
     ('variants_clock', (select count(*) from core.variant_usage)), ('stores_open', (select count(*) from {OPEN})),
     ('transactions', (select count(*) from core.transaction)), ('lines', (select count(*) from core.transaction_line))) t(k, v)"""),
  'coverage': q(f"""select case when src like 'asw:%' then 'Back-office extract (Detail + Rapport IT)' else 'Daily sales extract' end kind, replace(replace(src,'asw:',''),'pbi:','') file,
     strftime(min(txn_date),'%Y-%m-%d') d0, strftime(max(txn_date),'%Y-%m-%d') d1, count(distinct ticket_id) tickets, count(*) lines from core.transaction_line group by src order by d0"""),
  'segments': q(f"select coalesce(rfm_status,'(blank)') seg, count(*) n from raw.crm_customer group by 1 order by 2 desc")})
# Audience cube
dump('audience_cube.json', q(f"""with r as (select r.*, case when b.top_brand is null then 'OTHER BRANDS' else r.top_brand end brand_g
   from core.recommendation r left join (select top_brand from core.recommendation group by 1 order by count(*) desc limit 45) b using (top_brand))
  select action a, rfm_status s, brand_g b, coalesce(top_axe,'?') x, channel c, grp g, reachable r, count(*) n, sum(past_value) v, sum(score) p
  from r group by all"""))
dump('audience_stores.json', q(f"""select store_code st, action a, rfm_status s, grp g, count(*) n, sum(score) p from core.recommendation
  where reachable and channel='store' and store_code in {OPEN} group by all"""))
dump('baseline.json', q(f"select rfm_status s, customers n, return_rate r from core.segment_baseline order by r desc"))
# Purchase intelligence
dump('purchase.json', {
 'daily': q(f"""select strftime(txn_date,'%Y-%m-%d') d, count(*) tickets, count(card_pid) card_tickets, sum(net) net, sum(gross) gross, sum(discount) disc,
     sum(case when store_code in (select store_code from core.store where channel='e-shop') then net end) eshop from core.transaction group by 1 order by 1"""),
 'week_cmp': q(f"""select case when txn_date between '2025-12-01' and '2025-12-07' then 'W49 2025' else 'W49 2026' end wk,
     case when store_code in (select store_code from core.store where channel='e-shop') then 'E-shop' else 'Stores' end ch, count(*) tickets, sum(net) net, sum(discount) disc, sum(gross) gross, count(distinct store_code) stores
     from core.transaction where txn_date between '2025-12-01' and '2025-12-07' or txn_date between '2026-11-30' and '2026-12-06' group by all order by all"""),
 'axe_cmp': q(f"""select coalesce(nullif(axe,''),'?') axe, sum(case when txn_date between '2025-12-01' and '2025-12-07' then amount_ttc end) ly, sum(case when txn_date between '2026-11-30' and '2026-12-06' then amount_ttc end) ty
     from core.transaction_line where is_merch group by 1 having coalesce(ly,0)+coalesce(ty,0) > 50000 order by ty desc nulls last"""),
 'brand_cmp': q(f"""select brand, sum(case when txn_date between '2025-12-01' and '2025-12-07' then amount_ttc end) ly, sum(case when txn_date between '2026-11-30' and '2026-12-06' then amount_ttc end) ty,
     sum(case when txn_date between '2026-11-30' and '2026-12-06' and line_type='discount' then amount_ttc end) ty_disc,
     sum(case when txn_date between '2026-11-30' and '2026-12-06' and line_type='sale' then amount_ttc end) ty_gross
     from core.transaction_line where is_merch group by 1 order by ty desc nulls last limit 30"""),
 'store_cmp': q(f"""select store_code st, sum(case when txn_date between '2025-12-01' and '2025-12-07' then net end) ly, sum(case when txn_date between '2026-11-30' and '2026-12-06' then net end) ty,
     count(case when txn_date between '2026-11-30' and '2026-12-06' then 1 end) ty_tickets from core.transaction group by 1 order by ty desc nulls last"""),
 'promos': q(f"""select promo_id id, any_value(promo_desc) name, count(distinct ticket_id) tickets, sum(amount_ttc) disc from core.transaction_line l
     join (select ticket_id, retek_id, promo_id, promo_desc from raw.pbi_line where promo_id is not null and txn_date between '2026-11-30' and '2026-12-06') p using (ticket_id, retek_id)
     where l.line_type='discount' group by 1 order by disc asc limit 25"""),
 'products': q(f"""select v.designation p, v.brand b, sum(l.qty) units, sum(l.amount_ttc) net from core.transaction_line l join core.variant v using (retek_id)
     where l.is_merch and l.line_type='sale' and l.txn_date between '2026-11-30' and '2026-12-06' group by all order by net desc limit 30""")})
# Products
dump('products.json', q(f"""select v.retek_id id, v.designation d, v.brand b, v.axe x, v.famille f, v.size_value sz, v.size_unit su, v.is_set s, u.usage_days ud,
   v.units, v.net from core.variant v left join core.variant_usage u using (retek_id) where v.is_merch and coalesce(v.units,0) > 0 order by v.net desc"""))
dump('usage_rules.json', q(f"select * from core.usage_rule"))
import os
# Media (manual exports in ops.media_daily) and CRM campaign results (ops.campaign_result)
def has(t): return c.execute("select count(*) from information_schema.tables where table_schema='ops' and table_name=?", [t]).fetchone()[0] > 0
media = {'daily': [], 'campaigns': [], 'files': [], 'crm': [], 'crm_years': [], 'crm_monthly': [], 'crm_tests': 0}
if has('media_daily'):
    media['daily'] = q("select platform p, day::varchar d, sum(spend) spend, sum(impressions) imp, sum(clicks) clk, sum(conversions) conv, sum(revenue) rev, sum(sessions) ses from ops.media_daily where day is not null group by all order by d")
    media['campaigns'] = q("select platform p, campaign, min(day)::varchar d0, max(day)::varchar d1, sum(spend) spend, sum(impressions) imp, sum(clicks) clk, sum(conversions) conv, sum(revenue) rev, sum(sessions) ses from ops.media_daily group by all order by coalesce(sum(spend), 0) desc, coalesce(sum(sessions), 0) desc limit 200")
    media['files'] = q("select file, platform p, count(*) rows, min(day)::varchar d0, max(day)::varchar d1, max(loaded_at)::varchar loaded from ops.media_daily group by all order by loaded desc")
if has('campaign_result'):
    T = "(regexp_matches(lower(coalesce(name,'') || ' ' || coalesce(tags,'')), 'test') or coalesce(sent, 0) < 100)"
    base = f"from ops.campaign_result where name <> 'Overall' and not {T}"
    media['crm_tests'] = c.execute(f"select count(*) from ops.campaign_result where {T}").fetchone()[0]
    media['crm_years'] = q(f"""select channel ch, year(period_from) y, count(*) n, sum(sent) sent, sum(delivered) dlv, sum(opens) opens, sum(clicks) clk,
        sum(conversions) conv, sum(revenue) rev, sum(unsubscribes) unsub, max(period_from)::varchar last {base} group by all order by 1, 2""")
    media['crm_monthly'] = q(f"select channel ch, strftime(period_from, '%Y-%m') m, sum(sent) sent, sum(conversions) conv, sum(revenue) rev {base} group by all order by 2, 1")
    media['crm'] = q(f"""select channel ch, campaign_id id, name, subject, period_from::varchar d, sent, delivered dlv, opens, clicks clk, conversions conv,
        revenue rev, unsubscribes unsub {base} order by period_from desc""")
dump('media.json', media)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(OUT + f))
