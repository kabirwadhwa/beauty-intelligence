-- Who to contact, why, and in what order, for one tenant, as of the latest till date.
-- Everything here reads the whole loaded history: a purchase made at any time counts.
-- One recommendation per customer: the first action below that applies.
--   second_visit        one visit ever, made 7 to SECOND_VISIT_MAX_DAYS ago
--   christmas_comeback  bought last Nov-Dec, not yet this season (October to December only)
--   replenish           a personal-use product is running out and nothing in the same family was bought since
--   win_back            no purchase for LAPSE_DAYS or more
create or replace table core.run_meta as
select a.as_of, ':CAMPAIGN:' campaign_key, now() built_at,
  make_date(year(a.as_of)::int - 1, 11, 1) season_from, make_date(year(a.as_of)::int - 1, 12, 31) season_to, make_date(year(a.as_of)::int, 11, 1) this_season_from, month(a.as_of) >= 10 in_season
from (select coalesce(:AS_OF:, (select max(txn_date) from core.transaction)) as_of) a;

create or replace table core.cust_base as
with m as (select * from core.run_meta),
l as (select l.card_pid, l.brand, l.axe, l.txn_date, l.amount_ttc, v.is_set from core.transaction_line l join core.variant v using (retek_id), m
      where l.card_pid is not null and l.is_merch and l.line_type = 'sale' and l.txn_date <= m.as_of),
t as (select card_pid, count(*) tickets, count(distinct txn_date) visits, sum(net) net, min(txn_date) first_date, max(txn_date) last_date, mode(store_code) top_store,
        count(*) filter (where store_code in (:ESHOP:)) eshop_tickets
      from core.transaction, m where card_pid is not null and txn_date <= m.as_of group by 1),
g as (select l.card_pid, sum(amount_ttc) merch_gross, sum(amount_ttc) filter (where txn_date between m.season_from and m.season_to) xmas_gross,
        sum(amount_ttc) filter (where is_set and txn_date between m.season_from and m.season_to) xmas_set_gross
      from l, m group by 1),
br as (select card_pid, arg_max(brand, s) top_brand, arg_max(axe, s) top_axe from (select card_pid, brand, axe, sum(amount_ttc) s from l group by all) group by 1)
select t.*, g.merch_gross, coalesce(g.xmas_gross, 0) xmas_gross, coalesce(g.xmas_set_gross, 0) xmas_set_gross, br.top_brand, br.top_axe
from t join g using (card_pid) join br using (card_pid);

create or replace table core.back_now as
select distinct card_pid from core.transaction, core.run_meta m where card_pid is not null and txn_date > m.as_of - :BACK_DAYS: and txn_date <= m.as_of;

-- Rebuy dates: the latest personal-use purchase per customer and product family, so a rebuy of any kind resets the clock
create or replace table core.replen_item as
select card_pid, retek_id, designation, brand, axe, famille, usage_days, txn_date last_bought, qty,
  txn_date + cast(usage_days * greatest(1, least(qty, 3)) as int) due_date
from (select l.card_pid, l.retek_id, v.designation, v.brand, v.axe, v.famille, u.usage_days, l.txn_date, sum(l.qty) qty, sum(l.amount_ttc) amt
      from core.transaction_line l join core.variant v using (retek_id) join core.variant_usage u using (retek_id), core.run_meta m
      where l.card_pid is not null and l.line_type = 'sale' and l.txn_date <= m.as_of group by all)
qualify row_number() over (partition by card_pid, axe, famille order by txn_date desc, amt desc, retek_id) = 1;

-- Propensity: how often customers with the same recency, visit count and channel bought in the last BACK_DAYS, seen from the day
-- before that window. Small cells are pulled towards their recency x visits average. Refitted on each run, no CRM segment used
-- (the segment file is newer than the window, so it would leak the answer).
create or replace macro core.recency_band(d) as case when d <= 30 then 0 when d <= 60 then 1 when d <= 120 then 2 when d <= 210 then 3 when d <= 300 then 4 when d <= 365 then 5 else 6 end;
create or replace macro core.visit_band(n) as case when n <= 1 then 1 when n = 2 then 2 when n <= 4 then 3 when n <= 8 then 4 else 5 end;
create or replace table core.propensity_train as
with m as (select as_of - :BACK_DAYS: t0 from core.run_meta),
h as (select card_pid, count(distinct txn_date) visits, max(txn_date) last_date, count(*) filter (where store_code in (:ESHOP:)) e, count(*) n
      from core.transaction, m where card_pid is not null and txn_date <= m.t0 group by 1)
select h.card_pid, core.recency_band(date_diff('day', h.last_date, m.t0)) r, core.visit_band(h.visits) v, case when e = 0 then 's' when e = n then 'e' else 'b' end ch,
  (b.card_pid is not null)::int y, ('0x' || left(md5(h.card_pid || 'split'), 8))::ubigint % 2 fold
from h cross join m left join core.back_now b on b.card_pid = h.card_pid left join core.customer c on c.customer_key = h.card_pid
where not coalesce(c.is_staff_or_pro, false);

create or replace table core.propensity as
with p as (select r, v, avg(y) pr from core.propensity_train group by all)
select r, v, ch, count(*) customers, (sum(y) + 200 * any_value(p.pr)) / (count(*) + 200) rate from core.propensity_train join p using (r, v) group by all;

create or replace table core.segment_baseline as
select coalesce(c.rfm_status, '(none)') rfm_status, count(*) customers, avg((bn.card_pid is not null)::int) return_rate
from core.cust_base q cross join core.run_meta m left join core.customer c on c.customer_key = q.card_pid left join core.back_now bn on bn.card_pid = q.card_pid
where q.xmas_gross > 0 and not coalesce(c.is_staff_or_pro, false) group by 1;

-- Best-selling current products per brand and axe, for the offer suggestion
create or replace table core.top_now as
select brand, axe, is_set, arg_max(designation, net) designation, arg_max(retek_id, net) retek_id
from (select l.brand, l.axe, v.is_set, v.designation, l.retek_id, sum(l.amount_ttc) net from core.transaction_line l join core.variant v using (retek_id), core.run_meta m
      where l.is_merch and l.line_type = 'sale' and l.txn_date > m.as_of - :BACK_DAYS: and l.txn_date <= m.as_of group by all)
group by all;

create or replace table core.recommendation as
with c as (
  select q.*, cu.crm_user_id, cu.crm_customer_id, coalesce(cu.rfm_status, '(none)') rfm_status, cu.preferred_store, coalesce(cu.in_crm, false) in_crm, (b.card_pid is not null) is_back, m.*,
    coalesce(p.rate, 0) base_rate
  from core.cust_base q cross join core.run_meta m left join core.customer cu on cu.customer_key = q.card_pid
  left join core.back_now b on b.card_pid = q.card_pid
  left join core.propensity p on p.r = core.recency_band(date_diff('day', q.last_date, m.as_of)) and p.v = core.visit_band(q.visits)
    and p.ch = case when q.eshop_tickets = 0 then 's' when q.eshop_tickets = q.tickets then 'e' else 'b' end
  where not coalesce(cu.is_staff_or_pro, false) and coalesce(cu.rfm_status, '') <> 'GONE AWAY'),
r as (select card_pid, designation item, due_date from core.replen_item, core.run_meta m
      where due_date between m.as_of - :OVERDUE_MAX_DAYS: and m.as_of + :DUE_AHEAD_DAYS:
      qualify row_number() over (partition by card_pid order by abs(date_diff('day', due_date, m.as_of)), retek_id) = 1),
a as (
  select c.*, r.item, r.due_date,
    case when visits = 1 and rfm_status in ('NEW', 'ONE-OFFS', '(none)') and first_date between as_of - :SECOND_VISIT_MAX_DAYS: and as_of - 7 then 'second_visit'
         when is_back then null
         when in_season and last_date < this_season_from and xmas_gross > 0 and xmas_set_gross >= :GIFT_SET_SHARE: * xmas_gross then 'christmas_comeback'
         when r.due_date is not null then 'replenish'
         when in_season and last_date < this_season_from and xmas_gross > 0 then 'christmas_comeback'
         when last_date <= as_of - :LAPSE_DAYS: then 'win_back' end action
  from c left join r using (card_pid)),
s as (
  select a.card_pid customer_key, a.crm_user_id, a.crm_customer_id, a.rfm_status, a.action,
    case when coalesce(a.preferred_store, a.top_store) in (:ESHOP:) then 'e-shop' else 'store' end channel,
    coalesce(a.preferred_store, a.top_store) store_code, a.top_brand, a.top_axe,
    case a.action when 'replenish' then a.item else coalesce(tn.designation, ta.designation) end suggested_product,
    case a.action
      when 'replenish' then case when a.due_date <= a.as_of then 'Ran out around ' else 'Runs out around ' end || strftime(a.due_date, '%b %Y') || ': same item as last time'
      when 'second_visit' then 'First visit on ' || strftime(a.first_date, '%d %b') || ' for ' || a.top_brand || ', no second one yet'
      when 'christmas_comeback' then case when a.xmas_set_gross >= :GIFT_SET_SHARE: * a.xmas_gross then 'Bought ' || a.top_brand || ' gift sets last Christmas, not yet this one'
                                     else 'Shopped ' || a.top_brand || ' last Christmas, not yet this one' end
      else a.top_brand || ' buyer, last seen ' || strftime(a.last_date, '%b %Y') end reason,
    round(a.merch_gross, 2) past_value, a.last_date, a.base_rate,
    round(a.base_rate * least(greatest(a.net, 0) / a.tickets, :TICKET_CAP:), 2) score, a.merch_gross > 2 * :SPEND_CAP: high_spend_check,
    case when ('0x' || left(md5(a.card_pid || a.campaign_key), 8))::ubigint % 100 < :HOLDOUT_PCT: then 'holdout' else 'test' end grp,
    a.in_crm and a.crm_user_id is not null reachable, a.as_of
  from a
  left join core.top_now tn on tn.brand = a.top_brand and tn.axe = a.top_axe and tn.is_set = (a.action = 'christmas_comeback')
  left join core.top_now ta on ta.brand = a.top_brand and ta.axe = a.top_axe and ta.is_set = not (a.action = 'christmas_comeback')
  where a.action is not null)
-- Rank within each store (physical) and overall, for staff lists and CRM send caps. The key breaks ties so reruns agree.
select *, row_number() over (partition by channel, store_code order by score desc, past_value desc, customer_key) store_rank,
  row_number() over (order by score desc, past_value desc, customer_key) overall_rank,
  -- how far down the list: 1 = top 10% by expected sales, 2 = next 15%, 3 = next 25%, 4 = the other half
  case when percent_rank() over (order by score desc, past_value desc, customer_key) < .10 then 1 when percent_rank() over (order by score desc, past_value desc, customer_key) < .25 then 2
       when percent_rank() over (order by score desc, past_value desc, customer_key) < .50 then 3 else 4 end band
from s;

-- How well the score ranks: fitted on one half of the cards, tested on the other
create or replace table core.model_quality as
with p as (select r, v, avg(y) pr from core.propensity_train where fold = 0 group by all),
f as (select r, v, ch, (sum(y) + 200 * any_value(p.pr)) / (count(*) + 200) rate from core.propensity_train join p using (r, v) where fold = 0 group by all),
t as (select x.y, coalesce(f.rate, 0) s from core.propensity_train x left join f using (r, v, ch) where fold = 1 and r > 0),
k as (select y, rank() over (order by s) + (count(*) over (partition by s) - 1) / 2.0 rk, ntile(10) over (order by s desc, hash(rowid)) d from (select *, row_number() over () rowid from t))
select count(*) customers, avg(y) base_rate, (sum(rk) filter (where y = 1) - sum(y) * (sum(y) + 1) / 2.0) / nullif(sum(y) * (count(*) - sum(y))::double, 0) auc,
  avg(y) filter (where d = 1) / nullif(avg(y), 0) top_decile_lift from k;
