-- Canonical model, run inside one tenant's own database. Tokens like :ESHOP: are filled from the tenant config (pipeline.py).

create table if not exists raw.asw_detail(batch varchar, ticket_id bigint, card_pid varchar, line_no int, store_code int, retek_id bigint, designation varchar, brand varchar, brand_code int, diffusion varchar, axe varchar, famille varchar, qty double, amount_ttc double, promo_flag int);
create table if not exists raw.asw_ticket_promo(batch varchar, txn_date date, retail_week int, store_code int, ticket_id bigint, promo_id int, promo_desc varchar, amount double);
create table if not exists raw.pbi_line(batch varchar, ticket_id bigint, card_pid varchar, store_code int, retek_id bigint, qty double, amount_ttc double, txn_date date, promo_id int, promo_desc varchar, promo_flag int, designation varchar, brand varchar, brand_code int, diffusion varchar, axe varchar, famille varchar);
create table if not exists raw.crm_customer(crm_user_id varchar, crm_customer_id varchar, web_uuid varchar, card_pid varchar, rfm_status varchar, preferred_store int, loaded_on date);

-- Unified till lines from every source format
create or replace table core.transaction_line as
with keep as (  -- a ticket that appears in two overlapping extracts counts once, from the most complete one.
  -- The daily extracts win over the back-office ones, which for some periods hold only the tickets with a promotion.
  select 'asw' kind, ticket_id, arg_max(batch, (n, batch)) batch from (select ticket_id, batch, count(*) n from raw.asw_detail group by all) group by 2
  union all select 'pbi', ticket_id, arg_max(batch, (n, size)) from (select ticket_id, batch, count(*) n from raw.pbi_line group by all) join (select batch, count(*) size from raw.pbi_line group by 1) using (batch) group by 2
), fam as (  -- some daily extracts leave the product family empty: take it from the back-office ones
  select retek_id, max(famille) known from raw.asw_detail where famille <> '' group by 1
), d as (
  select d.ticket_id, p.txn_date, d.store_code, d.card_pid, d.line_no, d.retek_id, d.designation, d.brand, d.brand_code,
         d.diffusion, d.axe, d.famille, d.qty, d.amount_ttc, d.promo_flag, 'asw:'||d.batch src
  from raw.asw_detail d join (select ticket_id, min(txn_date) txn_date from raw.asw_ticket_promo group by 1) p using (ticket_id)
  semi join (select * from keep where kind = 'asw') k on k.ticket_id = d.ticket_id and k.batch = d.batch
  anti join (select ticket_id from keep where kind = 'pbi') a on a.ticket_id = d.ticket_id
), b as (
  select ticket_id, txn_date, store_code, card_pid, null::int, retek_id, designation, brand, brand_code, diffusion, axe, coalesce(famille, known),
         qty, amount_ttc, promo_flag, 'pbi:'||batch from raw.pbi_line x left join fam using (retek_id)
  semi join (select * from keep where kind = 'pbi') k on k.ticket_id = x.ticket_id and k.batch = x.batch
  where coalesce(designation, '') <> 'CASHBACK'   -- a way to pay, not a price cut, and absent from the back-office extracts
)
select *, case when promo_flag = -1 or amount_ttc < 0 and qty >= 0 then 'discount' when qty < 0 then 'return'
               when amount_ttc = 0 then 'free' else 'sale' end line_type,
  coalesce(diffusion in ('SELECTIF','MARQUES EXCL/MRD','PARAPHARMACIE','ACCESSOIRES')
    and axe not in ('VRAC CABINE','ECHANTILLONS','KDO MARQUES','INSTITUTS') and coalesce(brand_code, 0) not in (:EXCLUDED_BRAND_CODES:), false) is_merch
from (select * from d union all select * from b);

create or replace table core.store as
select store_code, store_code in (:ESHOP:) is_eshop, case when store_code in (:ESHOP:) then 'e-shop' else 'store' end channel,
  min(txn_date) first_seen, max(txn_date) last_seen, count(distinct ticket_id) tickets
from core.transaction_line group by all;

-- Product layer. In production this comes from the PIM, here it is derived from till designations.
create or replace table core.variant as
with v as (
  select retek_id, arg_max(designation, txn_date) designation, arg_max(brand, txn_date) brand, arg_max(axe, txn_date) axe,
    arg_max(famille, txn_date) famille, arg_max(diffusion, txn_date) diffusion, bool_or(is_merch) is_merch,
    sum(case when line_type='sale' then qty end) units, sum(amount_ttc) net
  from core.transaction_line group by 1)
select *, try_cast(replace(regexp_extract(designation, '(\d+(?:[.,]\d+)?) ?(ML|GR|G)\b', 1), ',', '.') as double) size_value,
  regexp_extract(designation, '(\d+(?:[.,]\d+)?) ?(ML|GR|G)\b', 2) size_unit,
  famille like 'COFFRET%' or regexp_matches(designation, '^(CN|CFDM|EL)\d\d ') or designation like '%+%' is_set
from v;

-- Usage rules: days one unit lasts. Placeholder defaults until the PIM supplies usage_days per variant
create or replace table core.usage_rule as select * from (values
  ('ALCOOL','ALCOOL', 2.7, 60, 540, null),
  ('SOIN','SOIN VISAGE', 1.6, 30, 180, null),
  ('SOIN','SOIN CORPS', 0.35, 30, 120, null),
  ('CAPILLAIRE', null, 0.2, 30, 120, null),
  ('MAQUILLAGE','TEINT', 3.0, 45, 150, null),
  ('MAQUILLAGE','YEUX', null, null, null, 90),
  ('MAQUILLAGE','LEVRES', null, null, null, 120)
) t(axe, famille, days_per_unit_size, min_days, max_days, fixed_days);

create table if not exists ops.usage_override(axe varchar, famille varchar, days int, set_by varchar, set_at timestamp default current_timestamp);

create or replace table core.variant_usage as
select v.retek_id,
  coalesce(o2.days, o1.days, r.fixed_days, least(greatest(round(v.size_value * r.days_per_unit_size), r.min_days), r.max_days)) usage_days,
  case when o2.days is not null or o1.days is not null then 'override' else 'rule' end usage_source
from core.variant v join core.usage_rule r on v.axe = r.axe and (r.famille is null or v.famille = r.famille)
left join ops.usage_override o1 on o1.axe = v.axe and o1.famille is null
left join ops.usage_override o2 on o2.axe = v.axe and o2.famille = v.famille
where v.is_merch and not v.is_set and (r.fixed_days is not null or v.size_value is not null or o1.days is not null or o2.days is not null);

create or replace table core.transaction as
select ticket_id, min(txn_date) txn_date, min(store_code) store_code, max(card_pid) card_pid,
  sum(case when line_type='sale' then amount_ttc else 0 end) gross, sum(case when line_type='discount' then amount_ttc else 0 end) discount,
  sum(case when line_type='return' then amount_ttc else 0 end) returns, sum(amount_ttc) net,
  sum(case when is_merch and line_type='sale' then qty else 0 end) merch_units, bool_or(line_type = 'discount') has_promo
from core.transaction_line group by 1;

-- Customer and identity. One customer per pseudonymised card, CRM ids linked to it
create or replace table core.identity_link as
select card_pid customer_key, 'card_pid' id_type, card_pid id_value from raw.crm_customer where card_pid is not null
union all select card_pid, 'crm_user_id', crm_user_id from raw.crm_customer where card_pid is not null and crm_user_id is not null
union all select card_pid, 'crm_customer_id', crm_customer_id from raw.crm_customer where card_pid is not null and crm_customer_id is not null
union all select card_pid, 'web_uuid', web_uuid from raw.crm_customer where card_pid is not null and web_uuid is not null
union all select distinct card_pid, 'card_pid', card_pid from core.transaction where card_pid is not null
  and card_pid not in (select card_pid from raw.crm_customer where card_pid is not null);

create or replace table core.customer as
with t as (select card_pid, count(*) tickets, min(txn_date) first_seen, max(txn_date) last_seen, sum(net) net
           from core.transaction where card_pid is not null group by 1),
-- staff and professional cards: judged on their busiest quarter, so the rule does not tighten as more history is loaded
busy as (select card_pid, max(n) max_quarter from (select card_pid, date_trunc('quarter', txn_date) q, count(*) n from core.transaction
         where card_pid is not null group by all) group by 1)
select coalesce(c.card_pid, t.card_pid) customer_key, c.crm_user_id, c.crm_customer_id, c.rfm_status, c.preferred_store,
  t.tickets, t.first_seen, t.last_seen, t.net, c.card_pid is not null in_crm,
  coalesce(busy.max_quarter, 0) >= :STAFF_TICKETS: is_staff_or_pro
from (select * from raw.crm_customer where card_pid is not null qualify row_number() over (partition by card_pid order by crm_user_id) = 1) c
full join t on c.card_pid = t.card_pid
left join busy on busy.card_pid = t.card_pid;
