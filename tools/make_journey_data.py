"""Customer journey cube for the app: one row per combination of behaviour features, counts and spend only.
No customer ids leave the warehouse. Usage: python tools/make_journey_data.py TENANT OUT_DIR

Customers: card holders who bought in the Q4 2025 window (core.cust_q4), staff and pros excluded.
Outcome: back = bought again in the current window (core.back_now).
"""
import json, os, sys
from beautyintel.tenancy import connect

T = sys.argv[1] if len(sys.argv) > 1 else 'mrn'
OUT = (sys.argv[2] if len(sys.argv) > 2 else 'app/data').rstrip('/') + '/'
c = connect(T, read_only=True)
ESHOP = 1050
c.execute(f"""
create temp table jc as
with q as (select * from core.cust_q4),
tx as (select card_pid, sum(gross) gross, sum(discount) disc, count(*) filter (where store_code = {ESHOP}) eshop_t, count(*) filter (where store_code <> {ESHOP}) store_t
       from core.transaction where card_pid is not null and txn_date < date '2026-01-01' group by 1),
bs as (select card_pid, max(s) / nullif(sum(s), 0) brand_share from (
         select card_pid, brand, sum(amount_ttc) s from core.transaction_line where card_pid is not null and is_merch and line_type = 'sale' and txn_date < date '2026-01-01' group by all) group by 1),
now as (select card_pid, sum(net) net26 from core.transaction where card_pid is not null and txn_date >= (select min(txn_date) from core.transaction where txn_date >= date '2026-01-01') group by 1),
tb as (select top_brand b from core.cust_q4 where top_brand is not null group by 1 order by sum(net) desc limit 12)
select
  case q.top_axe when 'ALCOOL' then 'Fragrance' when 'SOIN' then 'Skincare' when 'MAQUILLAGE' then 'Make-up' when 'CAPILLAIRE' then 'Haircare'
       when 'DERIVES' then 'Fragrance body lines' else 'Other' end axe,
  case when q.top_brand in (select b from tb) then q.top_brand else 'Other brands' end brand,
  case when tx.eshop_t > 0 and tx.store_t > 0 then 'Store + e-shop' when tx.eshop_t > 0 then 'E-shop only' else 'Store only' end ch,
  case when cu.rfm_status in ('VIP', 'LOYAL') then 'VIP & loyal' when cu.rfm_status = 'REGULAR' then 'Regular'
       when cu.rfm_status in ('ONE-OFFS', 'NEW') then 'One-off & new' when cu.rfm_status in ('LAPSED', 'INACTIVE', 'GONE AWAY') then 'Lapsed'
       else 'Not in CRM' end seg,
  case when coalesce(-tx.disc / nullif(tx.gross, 0), 0) < .10 then 'Full price' when -tx.disc / nullif(tx.gross, 0) < .35 then 'Some promo' else 'Deal-driven' end promo,
  case when q.set_gross > .5 * nullif(q.merch_gross, 0) then 'Gift sets' else 'Own use' end gift,
  case when q.tickets = 1 then '1 visit' when q.tickets = 2 then '2 visits' else '3+ visits' end freq,
  case when q.net < 50 then 'Under €50' when q.net < 150 then '€50–150' when q.net < 400 then '€150–400' else '€400+' end val,
  case when q.net >= 400 and q.tickets >= 2 then 'Big-basket regulars'
       when q.set_gross > .5 * nullif(q.merch_gross, 0) and q.tickets = 1 then 'Christmas gifters'
       when -tx.disc / nullif(tx.gross, 0) >= .35 then 'Deal hunters'
       when tx.eshop_t > 0 and tx.store_t > 0 then 'Omnichannel regulars'
       when coalesce(bs.brand_share, 0) >= .7 and q.tickets >= 2 then 'Brand devotees'
       when q.top_axe = 'SOIN' then 'Skincare ritualists'
       when q.tickets = 1 then 'One-visit shoppers' else 'Everyday regulars' end persona,
  (b.card_pid is not null) back, q.net net25, coalesce(now.net26, 0) net26, q.tickets
from q left join core.customer cu on cu.customer_key = q.card_pid
left join tx using (card_pid) left join bs using (card_pid) left join now using (card_pid)
left join core.back_now b on b.card_pid = q.card_pid
where not coalesce(cu.is_staff_or_pro, false)""")
DIMS = ['persona', 'axe', 'brand', 'ch', 'seg', 'promo', 'gift', 'freq', 'val']
LABEL = {'persona': 'Behaviour', 'axe': 'Category', 'brand': 'Brand', 'ch': 'Channel', 'seg': 'CRM segment', 'promo': 'Price behaviour',
         'gift': 'Buys for', 'freq': 'Visits', 'val': 'Christmas spend'}
vals = {d: [r[0] for r in c.execute(f"select {d} from jc group by 1 order by count(*) desc").fetchall()] for d in DIMS}
for d, order in {'freq': ['1 visit', '2 visits', '3+ visits'], 'val': ['Under €50', '€50–150', '€150–400', '€400+'],
                 'promo': ['Full price', 'Some promo', 'Deal-driven'], 'seg': ['VIP & loyal', 'Regular', 'One-off & new', 'Lapsed', 'Not in CRM']}.items():
    vals[d] = [v for v in order if v in vals[d]]
idx = {d: {v: i for i, v in enumerate(vals[d])} for d in DIMS}
rows = c.execute(f"select {', '.join(DIMS)}, back, count(*) n, sum(net25) net25, sum(net26) net26, sum(tickets) t from jc group by all").fetchall()
out = []
for r in rows:
    out.append([idx[d][r[i]] for i, d in enumerate(DIMS)] + [int(r[9]), r[10], round(r[11]), round(r[12]), r[13]])
meta = c.execute("""select (select min(txn_date) from core.transaction) d0, date '2025-12-14' d1,
   (select min(txn_date) from core.transaction where txn_date >= date '2026-01-01') b0, (select max(txn_date) from core.transaction) b1""").fetchone()
os.makedirs(OUT, exist_ok=True)
json.dump({'dims': DIMS, 'label': LABEL, 'values': vals, 'cols': DIMS + ['back', 'n', 'net25', 'net26', 'tickets'], 'rows': out,
           'window': {'base_from': str(meta[0]), 'base_to': str(meta[1]), 'back_from': str(meta[2]), 'back_to': str(meta[3])}},
          open(OUT + 'journey.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('journey.json', len(out), 'rows', os.path.getsize(OUT + 'journey.json'), 'bytes', sum(r[10] for r in rows), 'customers')
