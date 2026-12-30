"""Weekly figures for the Company page that weeks.json does not hold. Usage: company.py EMPLOYEE_DATA OUT.json
Totals only: no card number, no customer row. Gift cards (brand_code 1853) are left out everywhere."""
import json, sys, duckdb
from datetime import date, timedelta
D, OUT = sys.argv[1].rstrip('/'), sys.argv[2]
c = duckdb.connect()
end = date.fromisoformat(json.load(open(f'{D}/manifest.json'))['to'])
while end.weekday() != 6: end -= timedelta(1)          # last full week, Monday to Sunday
N = 12; first = end - timedelta(7 * N - 1); ly = end - timedelta(364)
months = sorted({(end - timedelta(k)).strftime('%Y-%m') for k in range(7 * N)} | {(ly - timedelta(k)).strftime('%Y-%m') for k in range(7)})
files = [f'{D}/lines/{m}.parquet' for m in months]
c.execute(f"create view p as from '{D}/products.parquet'; create view s as from '{D}/daily_store.parquet'")
c.execute(f"create view l as select x.*, brand, brand_code, supplier, diffusion, axe, name, unit_cost from read_parquet({files}) x left join p using(retek) where coalesce(brand_code,0)<>1853")
OWN = "(diffusion='MARQUES EXCL/MRD' and (brand like 'MARIONNAUD%' or brand='M.'))"
SPA = "diffusion='PRESTATIONS INSTITUT'"
M = f"""sum(amt) net, sum(amt) filter({SPA}) spa, count(distinct ticket) filter({SPA} and kind='sale' and amt>0) spa_tickets, sum(amt) filter({OWN}) own,
 -sum(amt) filter(kind='return') ret, sum(amt) filter(kind='sale') gross, -sum(amt) filter(kind='discount') disc,
 sum(amt) filter(unit_cost is not null)/1.2 ht, sum(case kind when 'discount' then 0 else qty*unit_cost end) cost"""
rows = lambda q: [dict(zip([d[0] for d in c.description], r)) for r in c.execute(q).fetchall()]
num = lambda r: {k: (round(float(v), 2) if v is not None and not isinstance(v, (str, int)) else v) for k, v in r.items()}
def span(a, b): return f"d between '{a}' and '{b}'"
weeks = [num(r) for r in rows(f"select (date '{end}'-d)//7 ago, {M} from l where {span(first, end)} group by 1 order by 1 desc")]
last = num(rows(f"select {M} from l where {span(ly - timedelta(6), ly)}")[0])
card = lambda a, b: c.execute(f"select sum(carded_tickets)/sum(tickets) from s where {span(a, b)}").fetchone()[0]
sup = [num(r) for r in rows(f"""select supplier, sum(amt) filter({span(end - timedelta(6), end)}) net, sum(amt) filter({span(ly - timedelta(6), ly)}) ly from l where supplier is not null group by 1 having net>0 order by net desc limit 12""")]
# everyday products that stop selling in stores: against October and against the week before, so that the end of an offer is not taken for a shortage
oct_ = f"d between '{end.year}-10-01' and '{end.year}-10-28'"
stopped = [num(r) for r in rows(f"""with w as (select retek, count(distinct store) filter({span(end - timedelta(6), end)}) st, coalesce(sum(qty) filter({span(end - timedelta(6), end)}),0) u,
    count(distinct store) filter({span(end - timedelta(13), end - timedelta(7))}) st4, coalesce(sum(qty) filter({span(end - timedelta(13), end - timedelta(7))}),0) u4, coalesce(sum(amt) filter({span(end - timedelta(13), end - timedelta(7))}),0) n4,
    coalesce(sum(qty) filter({oct_}),0)/4 o4 from read_parquet('{D}/lines/{end.year}-1*.parquet') where kind='sale' and store<>1050 and d>='{end.year}-10-01' group by 1)
 select w.retek, name, brand, st::int st, u::int u, st4::int st4, u4::int u4, round(n4)::int n4 from w join p using(retek)
 where o4>=30 and u4>=40 and u<.4*u4 and u<.4*o4 and name not similar to '(CN|CF|CP)[ 0-9].*' and name not like '%CALENDR%' and coalesce(diffusion,'') not in ('GNFR','PRESTATIONS INSTITUT','PRESTATIONS MAGASIN') order by n4 desc limit 15""")]
xm = lambda y, a, b: num(rows(f"select sum(amt) net, sum(qty) filter(kind in ('sale','return')) units from l where name like 'CN{y % 100}%' and {span(a, b)}")[0])
xmas = dict(ty=xm(end.year, end - timedelta(6), end), ly=xm(end.year - 1, ly - timedelta(6), ly))
spa = rows(f"""with x as (select card_id, max(d) last from read_parquet('{D}/lines/*.parquet') l join p using(retek)
   where {SPA} and kind='sale' and amt>0 and card_id is not null and d>'{end - timedelta(365)}' group by 1)
 select count(*) clients, count(*) filter(last<='{end - timedelta(90)}') away, count(*) filter(last<='{end - timedelta(90)}' and card_id in (select card_id from '{D}/crm_ids.parquet' where insider_id is not null)) reach from x""")[0]
out = dict(end=str(end), start=str(end - timedelta(6)), weeks=weeks, last_year=last, last_year_complete=ly.month == 12, card=round(card(end - timedelta(6), end), 4), card_ly=round(card(ly - timedelta(6), ly), 4),
           suppliers=sup, stopped=stopped, xmas=xmas, spa=spa)
json.dump(out, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps({k: v for k, v in out.items() if k != 'weeks'}, indent=1, ensure_ascii=False)); print(weeks[-2:])
