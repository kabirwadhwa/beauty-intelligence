"""Customer journeys: last season's card holders, how they shopped, and whether they have bought again since.
One row per combination of behaviours, with counts and spend only. Staff and professional cards are left out.

The season is the last quarter of the year before the latest till date. "Back" is any purchase after the last season
day that is loaded, so a customer who bought in June counts as back."""
from __future__ import annotations

import datetime as dt

from .weekly import ESHOP

DIMS = ['persona', 'axe', 'brand', 'ch', 'seg', 'promo', 'gift', 'freq', 'val']
LABEL = {'persona': 'Behaviour', 'axe': 'Category', 'brand': 'Brand', 'ch': 'Channel', 'seg': 'CRM segment', 'promo': 'Price behaviour',
         'gift': 'Buys for', 'freq': 'Visits', 'val': 'Christmas spend'}
ORDER = {'freq': ['1 visit', '2 visits', '3+ visits'], 'val': ['Under €50', '€50–150', '€150–400', '€400+'],
                 'promo': ['Full price', 'Some promo', 'Deal-driven'], 'seg': ['VIP & loyal', 'Regular', 'One-off & new', 'Lapsed', 'Not in CRM']}


def build(con) -> dict | None:
    y = con.execute("select year(as_of) - 1 from core.run_meta").fetchone()[0]
    # to the end of the last ISO week of that year, or the last loaded day before it
    d0, d1 = con.execute("select min(txn_date), max(txn_date) from core.transaction where txn_date between ? and ?", [dt.date(y, 10, 1), dt.date.fromisocalendar(y + 1, 1, 1) - dt.timedelta(days=1)]).fetchone()
    if d0 is None:
        return None
    b0, b1 = con.execute("select min(txn_date), max(txn_date) from core.transaction where txn_date > ?", [d1]).fetchone()
    if b0 is None:
        return None
    con.execute(f"""create or replace temp table season as
      with l as (select l.card_pid, l.brand, l.axe, l.amount_ttc, v.is_set from core.transaction_line l join core.variant v using (retek_id)
                 where l.card_pid is not null and l.is_merch and l.line_type = 'sale' and l.txn_date between date '{d0}' and date '{d1}'),
      t as (select card_pid, count(*) tickets, sum(net) net from core.transaction where card_pid is not null and txn_date between date '{d0}' and date '{d1}' group by 1),
      g as (select card_pid, sum(amount_ttc) merch_gross, coalesce(sum(amount_ttc) filter (where is_set), 0) set_gross from l group by 1),
      m as (select card_pid, arg_max(brand, s) top_brand, arg_max(axe, s) top_axe from (select card_pid, brand, axe, sum(amount_ttc) s from l group by all) group by 1)
      select * from t join g using (card_pid) join m using (card_pid)""")
    con.execute(f"""create or replace temp table jc as
with q as (from season),
tx as (select card_pid, sum(gross) gross, sum(discount) disc, count(*) filter (where store_code in {ESHOP}) eshop_t, count(*) filter (where store_code not in {ESHOP}) store_t
       from core.transaction where card_pid is not null and txn_date between date '{d0}' and date '{d1}' group by 1),
bs as (select card_pid, max(s) / nullif(sum(s), 0) brand_share from (
         select card_pid, brand, sum(amount_ttc) s from core.transaction_line where card_pid is not null and is_merch and line_type = 'sale' and txn_date between date '{d0}' and date '{d1}' group by all) group by 1),
now as (select card_pid, sum(net) net26 from core.transaction where card_pid is not null and txn_date > date '{d1}' group by 1),
tb as (select top_brand b from season where top_brand is not null group by 1 order by sum(net) desc limit 12)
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
  (now.card_pid is not null) back, q.net net25, coalesce(now.net26, 0) net26, q.tickets
from q left join core.customer cu on cu.customer_key = q.card_pid
left join tx using (card_pid) left join bs using (card_pid) left join now using (card_pid)

where not coalesce(cu.is_staff_or_pro, false)""")
    vals = {d: [r[0] for r in con.execute(f"select {d} from jc group by 1 order by count(*) desc, 1").fetchall()] for d in DIMS}
    for d, order in ORDER.items():
        vals[d] = [v for v in order if v in vals[d]]
    idx = {d: {v: i for i, v in enumerate(vals[d])} for d in DIMS}
    out = []
    for r in con.execute(f"select {', '.join(DIMS)}, back, count(*), sum(net25), sum(net26), sum(tickets) from jc group by all order by all").fetchall():
        out.append([idx[d][r[i]] for i, d in enumerate(DIMS)] + [int(r[9]), r[10], round(r[11]), round(r[12]), int(r[13])])
    return {"dims": DIMS, "label": LABEL, "values": vals, "cols": DIMS + ["back", "n", "net25", "net26", "tickets"], "rows": out,
            "window": {"base_from": str(d0), "base_to": str(d1), "back_from": str(b0), "back_to": str(b1)}}
