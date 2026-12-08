-- Replenishment and reactivation decisions for one tenant, as of the latest till date.
-- One recommendation per customer: the highest-value action that applies.
create or replace table core.run_meta as
select coalesce(:AS_OF:, (select max(txn_date) from core.transaction)) as_of, ':CAMPAIGN:' campaign_key, now() built_at;

create or replace table core.cust_q4 as
with base as (
  select l.card_pid, l.ticket_id, l.txn_date, l.store_code, l.retek_id, l.brand, l.axe, l.famille, l.qty, l.amount_ttc, l.line_type, l.is_merch, v.is_set
  from core.transaction_line l join core.variant v using (retek_id)
  where l.card_pid is not null and l.txn_date < (select as_of - :HISTORY_END_DAYS: from core.run_meta)),
t as (select card_pid, count(distinct ticket_id) tickets, sum(amount_ttc) net, max(txn_date) last_date,
        sum(case when is_merch and line_type='sale' and txn_date >= (select as_of - :SEASON_START_DAYS: from core.run_meta) then amount_ttc else 0 end) xmas_gross,
        sum(case when is_merch and line_type='sale' and is_set then amount_ttc else 0 end) set_gross,
        sum(case when is_merch and line_type='sale' then amount_ttc else 0 end) merch_gross,
        mode(store_code) top_store
      from base group by 1),
br as (select card_pid, arg_max(brand, s) top_brand, arg_max(axe, s) top_axe
       from (select card_pid, brand, axe, sum(amount_ttc) s from base where is_merch and line_type='sale' group by all) group by 1)
select * from t join br using (card_pid);

create or replace table core.back_now as
select distinct card_pid from core.transaction where card_pid is not null and txn_date >= (select as_of - :BACK_DAYS: from core.run_meta);

-- Replenishable items: latest personal-use purchase per customer and variant, with due date
create or replace table core.replen_item as
select *, last_bought + cast(usage_days * greatest(1, least(qty, 3)) as int) due_date from (
  select l.card_pid, l.retek_id, v.designation, v.brand, v.axe, v.famille, u.usage_days, max(l.txn_date) last_bought, sum(l.qty) qty
  from core.transaction_line l join core.variant v using (retek_id) join core.variant_usage u using (retek_id)
  where l.card_pid is not null and l.line_type = 'sale' and l.txn_date < (select as_of - :HISTORY_END_DAYS: from core.run_meta)
  group by all);

-- Observed return rate by CRM segment in the current window: the baseline propensity, recalibrated each run
create or replace table core.segment_baseline as
select coalesce(c.rfm_status, '(none)') rfm_status, count(*) customers, avg((b.card_pid is not null)::int) return_rate
from core.cust_q4 q left join core.customer c on c.customer_key = q.card_pid left join core.back_now b on b.card_pid = q.card_pid
where not coalesce(c.is_staff_or_pro, false) group by 1;

-- Best-selling current products per brand and axe, for the offer suggestion
create or replace table core.top_now as
select brand, axe, is_set, arg_max(designation, net) designation, arg_max(retek_id, net) retek_id
from (select l.brand, l.axe, v.is_set, v.designation, l.retek_id, sum(l.amount_ttc) net from core.transaction_line l join core.variant v using (retek_id)
      where l.is_merch and l.line_type = 'sale' and l.txn_date >= (select as_of - :BACK_DAYS: from core.run_meta) group by all)
group by all;

create or replace table core.recommendation as
with c as (
  select q.*, cu.crm_user_id, cu.crm_customer_id, coalesce(cu.rfm_status, '(none)') rfm_status, cu.preferred_store, cu.in_crm,
    coalesce(sb.return_rate, 0) base_rate, (b.card_pid is not null) is_back
  from core.cust_q4 q left join core.customer cu on cu.customer_key = q.card_pid
  left join core.segment_baseline sb on sb.rfm_status = coalesce(cu.rfm_status, '(none)')
  left join core.back_now b on b.card_pid = q.card_pid
  where not coalesce(cu.is_staff_or_pro, false) and coalesce(cu.rfm_status, '') <> 'GONE AWAY'),
r as (select card_pid, arg_max(designation, last_bought) item, arg_max(retek_id, last_bought) item_retek, max(due_date) due_date, max(last_bought) last_bought
      from core.replen_item group by 1),
a as (
  select c.*, r.item, r.item_retek, r.due_date,
    case when is_back then null
         when xmas_gross > 0 and set_gross >= :GIFT_SET_SHARE: * merch_gross then 'christmas_comeback'
         when r.due_date is not null and r.due_date between (select as_of - :OVERDUE_MAX_DAYS: from core.run_meta) and (select as_of + :DUE_AHEAD_DAYS: from core.run_meta) then 'replenish'
         when rfm_status in ('LAPSED','INACTIVE') then 'win_back'
         when xmas_gross > 0 then 'christmas_comeback'
         else 'win_back' end action
  from c left join r using (card_pid))
select a.card_pid customer_key, a.crm_user_id, a.crm_customer_id, a.rfm_status, a.action,
  case when coalesce(a.preferred_store, a.top_store) in (:ESHOP:) then 'e-shop' else 'store' end channel,
  coalesce(a.preferred_store, a.top_store) store_code, a.top_brand, a.top_axe,
  case a.action when 'replenish' then a.item else coalesce(tn.designation, ta.designation) end suggested_product,
  case a.action when 'replenish' then 'Ran out around ' || strftime(a.due_date, '%b %Y') || ': same item as last time'
       when 'christmas_comeback' then case when a.set_gross >= :GIFT_SET_SHARE: * a.merch_gross then 'Bought ' || a.top_brand || ' gift sets last Christmas, not back yet'
                                      else 'Shopped ' || a.top_brand || ' last Christmas, not back yet' end
       else 'Lapsed ' || a.top_brand || ' buyer' end reason,
  round(a.merch_gross, 2) past_value, a.base_rate,
  round(a.base_rate * least(a.merch_gross, :SPEND_CAP:), 2) score, a.merch_gross > 2 * :SPEND_CAP: high_spend_check,
  case when ('0x' || left(md5(a.card_pid || (select campaign_key from core.run_meta)), 8))::ubigint % 100 < :HOLDOUT_PCT: then 'holdout' else 'test' end grp,
  a.in_crm and a.crm_user_id is not null reachable, (select as_of from core.run_meta) as_of
from a
left join core.top_now tn on tn.brand = a.top_brand and tn.axe = a.top_axe and tn.is_set = (a.action = 'christmas_comeback')
left join core.top_now ta on ta.brand = a.top_brand and ta.axe = a.top_axe and ta.is_set = not (a.action = 'christmas_comeback')
where a.action is not null;

-- Rank within each store (physical) and overall, for staff lists and CRM send caps
create or replace table core.recommendation as
select *, row_number() over (partition by channel, store_code order by score desc, past_value desc) store_rank,
  row_number() over (order by score desc, past_value desc) overall_rank
from core.recommendation;
