"""Cross-data insights for the app's "What the data says" page (web/#insights).

Joins the back-office till extracts (Q4 2025 + 2026 W1-W45), the Power BI daily extracts (30 Nov-14 Dec 2026),
the customer file (RFM, preferred store), the Insider profile exports (tier, all cards), the Insider panel exports
(via data/media.json) and the GA4 snapshot (data/web.json), and writes data/insights.json (aggregates only).

Usage: python tools/make_insights_data.py   (paths below; raw zips must be unzipped into RAW/<batch>/)
Card numbers stay inside the local DuckDB file; nothing card-level is written out.
"""
import duckdb, glob, os, json, re, collections, datetime as dt
import pyarrow as pa
from python_calamine import CalamineWorkbook

PF = os.environ.get('BI_PROJECT_FILES', '/mnt/project-files')
RAW = os.environ.get('BI_RAW', '/home/user/raw')
DB = os.environ.get('BI_INSIGHTS_DB', '/home/user/work/w.duckdb')
APP = os.environ.get('BI_APP_DATA', PF + '/beauty-intel/app/data/')
os.makedirs(os.path.dirname(DB), exist_ok=True)
con = duckdb.connect(DB)
con.execute("set threads=4; set memory_limit='12GB'; set preserve_insertion_order=false")
q = lambda s: con.execute(s).fetchall()

# ---- 1. back-office extracts ----
N=lambda c: f"try_cast(replace(trim({c}),',','') as double)"
con.execute("""create table if not exists line(batch varchar, ticket bigint, card varchar, store int, retek bigint, des varchar, brand varchar,
 brand_code int, diff varchar, axe varchar, fam varchar, qty double, amt double, flag int)""")
con.execute("create table if not exists tpromo(batch varchar, d date, store int, ticket bigint, promo_id int, promo varchar, amt double)")
for d in sorted(glob.glob(RAW + '/*/')):
    b=os.path.basename(d.rstrip('/'))
    if con.execute("select count(*) from line where batch=?",[b]).fetchone()[0]: continue
    det=d+'Detail.csv'; rap=d+'Rapport IT.csv'
    con.execute(f"""insert into line select '{b}', {N('"N° de Ticket"')}::bigint, nullif(trim("Card Number"),''), {N('"Magasin Code"')}::int,
      {N('"Id Retek"')}::bigint, trim("Designation Produit"), trim("Marque"), {N('"Code Marque Deps"')}::int, trim("Diffusion"), trim("Axe"), trim("Famille"),
      {N('"Vente en volume"')}, {N('"Ventes au PVTTC Constaté"')}, {N('"Promotionflag"')}::int
      from read_csv('{det}', skip=2, header=true, all_varchar=true) where {N('"N° de Ticket"')} is not null and {N('"Id Retek"')} is not null
      and trim(coalesce("N° de ligne du ticket",''))<>''""")
    con.execute(f"""insert into tpromo select '{b}', strptime(trim("Date Transac"),'%m/%d/%y')::date, {N('"Magasin Code"')}::int, {N('Globaltxnid')}::bigint,
      {N('"Promo Id"')}::int, trim("Prom Desc"), {N('Montant')} from read_csv('{rap}', skip=3, header=true, all_varchar=true)
      where {N('Globaltxnid')} is not null and "Date Transac" like '%/%'""")
    print(b, con.execute("select count(*), count(distinct ticket) from line where batch=?",[b]).fetchone(), flush=True)

# ---- 2. Power BI daily extracts, customer file, tiers ----
def num(v):
    try: return float(v) if v not in (None,'') else None
    except: return None
def day(v):
    if isinstance(v,dt.datetime): return v.date()
    if isinstance(v,dt.date): return v
    x=num(v); return dt.date(1899,12,30)+dt.timedelta(days=int(x)) if x else None
def card(v):
    if v in (None,''): return None
    return str(int(v)) if isinstance(v,float) else str(v).strip()
con.execute("""create table if not exists pbi(batch varchar, ticket bigint, card varchar, store int, retek bigint, qty double, amt double, d date,
 promo_id int, promo varchar, flag int, des varchar, brand varchar, brand_code int, diff varchar, axe varchar, fam varchar)""")
files={'p1':PF+'/30 nov to 12 dec.xlsx','p2':PF+'/extracts/sales_2026-12-08to13.xlsx','p3':PF+'/extracts/sales_2026-12-14.xlsx'}
for b,f in files.items():
    if con.execute("select count(*) from pbi where batch=?",[b]).fetchall()[0][0]: continue
    rows=CalamineWorkbook.from_path(f).get_sheet_by_index(0).to_python()
    h=[str(x).strip() for x in rows[0]]; ix={k:h.index(k) for k in h}; body=rows[1:]
    c=lambda k,fn:[fn(r[ix[k]]) for r in body]
    i=lambda v:(int(num(v)) if num(v) is not None else None)
    s=lambda v:None if v in (None,'') else str(v).strip()
    t=pa.table({'ticket':c('GlobalTxnId',i),'card':c('Card Number',card),'store':c('MAGASIN_CODE',i),'retek':c('PRODUIT_ID_RETEK',i),'qty':c('Quantity',num),
      'amt':c('Amount',num),'d':c('DAY_DT',day),'promo_id':c('PROMO_ID',i),'promo':c('PROM_DESC',s),'flag':c('PromotionFlag',i),'des':c('PRODUIT_LIB',s),
      'brand':c('MARQUE_NOM',s),'brand_code':c('Code Marque Deps',i),'diff':c('Diffusion',s),'axe':c('AXE_nom',s),'fam':c('CLASS_NAME',s)})
    con.register('t',t); con.execute(f"insert into pbi select '{b}',* from t"); con.unregister('t')
    print(b, con.execute("select count(*),min(d),max(d) from pbi where batch=?",[b]).fetchone(), flush=True)
con.execute(f"""create or replace table cust as select "Card Number" card, "Customer Id" cid, "Rfm Score Asw" rfm, try_cast("Preferred Store Id" as int) pstore
 from read_csv('{PF}/customers info.csv', all_varchar=true) where "Card Number" is not null""")
print(con.execute("select count(*) from cust").fetchone())
con.execute(f"""create or replace table tier as select "Card Number" card, "Tier Name" tier from read_csv('{PF}/marionnaudfrance_unified-customer-profile_2-attributes_2026-12-16_10-55-15_export.csv', all_varchar=true) where "Card Number" is not null""")
con.execute(f"""create or replace table db1 as select distinct "Card Number" card from read_csv('{PF}/marionnaudfrance_unified-customer-profile_1-attribute_2026-12-17_16-25-36_export.csv', all_varchar=true) where "Card Number" is not null""")
print(con.execute("select (select count(*) from tier),(select count(*) from db1)").fetchall())

# ---- 3. tickets ----
con.execute("create or replace table tdate as select ticket, min(d) d from tpromo group by 1")
con.execute("""create or replace table L as
 select l.ticket, t.d, l.store, l.card, l.retek, l.des, l.brand, l.brand_code, l.diff, l.axe, l.fam, l.qty, l.amt, l.flag, 'asw' src
 from line l join tdate t using(ticket)
 union all
 select ticket, d, store, card, retek, des, brand, brand_code, diff, axe, fam, qty, amt, flag, 'pbi' from pbi where batch in ('p1','p2') or (batch='p3' and d=date '2026-12-14')""")
con.execute("""create or replace table T as select ticket, any_value(d) d, any_value(store) store, any_value(card) card,
 sum(amt) filter (where coalesce(brand_code,0)<>1853) net,
 sum(amt) filter (where coalesce(brand_code,0)<>1853 and flag=0 and amt>0) gross,
 sum(amt) filter (where coalesce(brand_code,0)<>1853 and flag=-1) disc,
 bool_or(diff='PRESTATIONS INSTITUT' and amt>0) inst,
 count(*) filter (where flag=0 and qty>0 and amt>0 and coalesce(brand_code,0)<>1853) items
 from L group by ticket""")

# ---- 4. customer tables ----
con.execute("""create or replace table staff as select card from T where card is not null and items>0 and d between '2025-12-29' and '2026-11-06' group by 1 having count(*)>=45""")
con.execute("""create or replace table T2 as select *, case when d between '2025-10-06' and '2025-12-14' then 'q4' when d between '2025-12-29' and '2026-11-06' then 'y26'
 when d>= '2026-11-30' then 'x26' else 'other' end per, store=1050 eshop from T where items>0 and card is not null and card not in (select card from staff)""")
con.execute("""create or replace table C as select card,
 count(*) filter (where per='q4') q4_t, sum(net) filter (where per='q4') q4_net, sum(gross) filter (where per='q4') q4_gross, sum(disc) filter (where per='q4') q4_disc,
 count(*) filter (where per='q4' and eshop) q4_e,
 count(*) filter (where per='y26') y_t, count(distinct d) filter (where per='y26') y_days, sum(net) filter (where per='y26') y_net, sum(gross) filter (where per='y26') y_gross, sum(disc) filter (where per='y26') y_disc,
 count(*) filter (where per='y26' and eshop) y_e, count(*) filter (where per='y26' and not eshop) y_s, bool_or(inst and per='y26') y_inst,
 min(d) filter (where per='y26') y_first, max(d) filter (where per='y26') y_last,
 count(*) filter (where per='x26') x_t, sum(net) filter (where per='x26') x_net
 from T2 group by 1""")
con.execute("""create or replace table N as with x as (select card, d, row_number() over (partition by card order by d) rn from (select distinct card, d from T2 where per='y26'))
 select a.card, a.d fst, b.d snd from x a left join x b on a.card=b.card and b.rn=2 where a.rn=1 and a.d between '2026-01-05' and '2026-05-08' and a.card in (select card from C where q4_t=0)""")
con.execute("""create or replace table NF as select n.card, n.fst, n.snd, l.brand, l.axe, sum(l.amt) a from N n join T2 t on t.card=n.card and t.d=n.fst
  join L l on l.ticket=t.ticket where l.flag=0 and l.amt>0 and coalesce(l.brand_code,0)<>1853 group by all""")

con.execute("""create or replace table HS as select card, store from (select card, store, count(*) n from T2 where per='q4' group by 1,2) qualify row_number() over (partition by card order by n desc, store)=1""")
con.execute("""create or replace table SR as select h.store, count(*) n, avg((c.y_t>0)::int) ret, avg(c.q4_t) v, sum(c.q4_net) q4net, avg((c.q4_t=1)::int) one from HS h join C c using(card) where h.store<>1050 group by 1 having count(*)>=500""")
con.execute("""create or replace table G as select t.card, bool_or(l.fam ilike '%COFFRET%') gift from T2 t join L l using(ticket) where t.per='q4' and l.flag=0 and l.amt>0 group by 1""")
con.execute("""create or replace table SRx as with b as (select h.store, least(c.q4_t,3) v, (c.y_t>0)::int r, c.q4_net from HS h join C c using(card) where h.store<>1050),
 e as (select v, avg(r) er from b group by 1)
 select store, count(*) n, avg(r) ret, avg(er) exp, avg(r)-avg(er) lift, sum(q4_net)/count(*) val from b join e using(v) group by 1 having count(*)>=500""")
con.execute("create or replace table NFb as select * from NF qualify row_number() over (partition by card order by a desc)=1")
con.execute("create or replace table tier1 as select card, any_value(tier) tier from tier group by 1")
con.execute("create or replace table cust1 as select card, any_value(rfm) rfm, any_value(pstore) pstore from cust group by 1")

# ---- 5. outputs ----
O={}
# new customer return curve, cumulative by day 0..180 step 7
tot=q("select count(*) from N")[0][0]
O['new_curve']={'n':tot,'pts':[[k, q(f"select avg(coalesce(snd-fst<={k},false)::int) from N")[0][0]] for k in range(0,183,7)]}
# Q4'25 cohort: cumulative share back by date in 2026 (weekly)
con.execute("create or replace table QF as select card, y_first from C where q4_t>0")
n=q("select count(*) from QF")[0][0]
O['q4_curve']={'n':n,'pts':[[str(d), v] for d,v in q("""with w as (select unnest(generate_series(date '2026-01-04', date '2026-11-08', interval 7 day))::date d)
  select d, (select count(*) from QF where y_first<=w.d)/%d from w order by d""" % n)]}
O['q4_groups']=[dict(g=g,n=a,r=b,q4=c,y=e) for g,a,b,c,e in q("""select g, count(*), avg((y_t>0)::int), avg(q4_net), avg(coalesce(y_net,0)) from (
  select *, case when q4_t=1 then '1 visit' when q4_t=2 then '2 visits' else '3+ visits' end g from C where q4_t>0
  union all select *, case when q4_e=0 then 'Store only' when q4_e=q4_t then 'E-shop only' else 'Store + e-shop' end from C where q4_t>0
  union all select c.*, case when g.gift then 'Gift sets, 1 visit' else 'Own use, 1 visit' end from C c join G g using(card) where c.q4_t=1) group by 1""")]
O['q4']=dict(zip(['n','net','back','back_net','dec','any'], q("select count(*), sum(q4_net), count(*) filter (where y_t>0), sum(q4_net) filter (where y_t>0), count(*) filter (where x_t>0), count(*) filter (where y_t>0 or x_t>0) from C where q4_t>0")[0]))
O['q4_onevisit_gone']=dict(zip(['n','net'], q("select count(*), sum(q4_net) from C where q4_t=1 and coalesce(y_t,0)=0")[0]))
O['ret_value']=q("select avg(y_net) from C where q4_t>0 and y_t>0")[0][0]
# Dec pacing by channel and daily
O['pace']=[dict(p=p,ch='E-shop' if e else 'Stores',t=t,net=nt,gross=g,disc=d) for p,e,t,nt,g,d in q("""select case when d>='2026-01-01' then 'ty' else 'ly' end, store=1050, count(*), sum(net), sum(gross), sum(disc)
  from T where items>0 and (d between '2026-11-30' and '2026-12-14' or d between '2025-12-01' and '2025-12-15') group by all order by all""")]
O['pace_daily']=[dict(i=i,ty=a,ly=b) for i,a,b in q("""with x as (select case when d>='2026-01-01' then d-date '2026-11-30' else d-date '2025-12-01' end i, d>='2026-01-01' ty, sum(net) n from T where items>0 and (d between '2026-11-30' and '2026-12-14' or d between '2025-12-01' and '2025-12-15') group by all)
  select i, sum(n) filter (where ty), sum(n) filter (where not ty) from x group by 1 order by 1""")]
O['pace_oct']=[dict(p=p,ch='E-shop' if e else 'Stores',net=nt) for p,e,nt in q("""select case when d>='2026-01-01' then 'ty' else 'ly' end, store=1050, sum(net) from T where items>0 and (d between '2026-10-05' and '2026-11-06' or d between '2025-10-06' and '2025-11-07') group by all order by all""")]
# customer structure 2026
O['days']=[dict(k=k,n=a,net=b) for k,a,b in q("select least(y_days,5), count(*), sum(y_net) from C where y_t>0 group by 1 order by 1")]
O['conc']=dict(zip(['p1','p5','p10','p20','bottom50','n','net'], q("""with r as (select y_net, ntile(100) over (order by y_net desc) p from C where y_t>0 and y_net>0) select sum(y_net) filter (where p<=1)/sum(y_net), sum(y_net) filter (where p<=5)/sum(y_net), sum(y_net) filter (where p<=10)/sum(y_net), sum(y_net) filter (where p<=20)/sum(y_net), sum(y_net) filter (where p>50)/sum(y_net), count(*), sum(y_net) from r""")[0]))
O['omni']=[dict(g=g,n=a,net=b,avg=c,visits=d,med=e) for g,a,b,c,d,e in q("select case when y_e=0 then 'Store only' when y_s=0 then 'E-shop only' else 'Store + e-shop' end, count(*), sum(y_net), avg(y_net), avg(y_t), median(y_net) from C where y_t>0 group by 1 order by 4 desc")]
O['omni_tier']=[dict(t=t,n=a,r=b) for t,a,b in q("select t.tier, count(*), avg((y_e>0 and y_s>0)::int) from C c join tier1 t using(card) where y_t>0 and t.tier in ('Privilege Member','Privilege VIP','Privilege Diamond') group by 1 order by 3")]
O['inst']=[dict(i=i,n=a,avg=b,visits=c) for i,a,b,c in q("select coalesce(y_inst,false), count(*), avg(y_net), avg(y_t) from C where y_s>0 group by 1")]
r180="avg(coalesce(snd-fst<=180,false)::int)"
O['gate_axe']=[dict(k=k,n=a,r=b) for k,a,b in q(f"select axe, count(*), {r180} r from NFb group by 1 having count(*)>3000 order by r desc")]
O['gate_brand']=[dict(k=k,n=a,r=b) for k,a,b in q(f"select brand, count(*), {r180} r from NFb group by 1 having count(*)>5000 order by r desc")]
O['first_inst']=[dict(i=i,n=a,r=b) for i,a,b in q(f"select t.inst, count(*), {r180} from N n join (select card,d,bool_or(inst) inst from T2 group by 1,2) t on t.card=n.card and t.d=n.fst group by 1")]
O['rep_value']=dict(zip(['n','after','first'], q("select count(*), avg(c.y_net - f.net), avg(f.net) from N n join C c using(card) join (select card,d,sum(net) net from T2 group by 1,2) f on f.card=n.card and f.d=n.fst where n.snd-n.fst<=180")[0]))
O['quiet']=[dict(t=t,n=a,q=b,net=c,never=d,avg=e,days=f) for t,a,b,c,d,e,f in q("""select t.tier, count(*), count(*) filter (where c.y_t>0 and c.y_last<'2026-09-01' and coalesce(c.x_t,0)=0),
  sum(c.y_net) filter (where c.y_t>0 and c.y_last<'2026-09-01' and coalesce(c.x_t,0)=0), count(*) filter (where coalesce(c.y_t,0)=0 and coalesce(c.x_t,0)=0),
  avg(c.y_net) filter (where c.y_t>0 and c.y_last<'2026-09-01' and coalesce(c.x_t,0)=0), median(date '2026-12-14'-c.y_last) filter (where c.y_t>0 and c.y_last<'2026-09-01' and coalesce(c.x_t,0)=0)
  from tier1 t left join C c using(card) where t.tier in ('Privilege VIP','Privilege Diamond') group by 1""")]
O['store']=dict(zip(['n','p10','p25','p50','p75','p90','min','max'], q("select count(*), quantile_cont(lift,0.1), quantile_cont(lift,0.25), median(lift), quantile_cont(lift,0.75), quantile_cont(lift,0.9), min(lift), max(lift) from SRx")[0]))
O['store_gap']=dict(zip(['stores','cust'], q("with p as (select quantile_cont(lift,0.25) p25, median(lift) md from SRx) select count(*), sum((md-lift)*n) from SRx, p where lift<p25")[0]))
O['store_rows']=[dict(st=s,n=a,ret=b,exp=c,lift=d) for s,a,b,c,d in q("select store,n,ret,exp,lift from SRx order by lift desc")]
O['store_hist']=[dict(b=b,n=a) for b,a in q("select floor(lift*100/2.5)*2.5 b, count(*) from SRx group by 1 order by 1")]
O['reach']=dict(zip(['n','net','tot','totnet'], q("""select count(*) filter (where d.card is null and k.card is null), sum(coalesce(y_net,0)+coalesce(x_net,0)) filter (where d.card is null and k.card is null), count(*), sum(coalesce(y_net,0)+coalesce(x_net,0))
  from C c left join db1 d using(card) left join cust1 k using(card) where y_t>0 or x_t>0""")[0]))
O['underrec']=dict(zip(['n','net','vip_med'], q("select count(*) filter (where t.tier='Privilege Member' and y_net>=800), sum(y_net) filter (where t.tier='Privilege Member' and y_net>=800), median(y_net) filter (where t.tier='Privilege VIP' and y_t>0) from C c join tier1 t using(card)")[0]))
O['pstore']=q("""with s as (select card, store, count(*) n from T2 where per='y26' group by 1,2 qualify row_number() over (partition by card order by n desc, store)=1)
  select count(*), avg((s.store=k.pstore)::int) from s join cust1 k using(card) where k.pstore is not null""")[0]
O['totals']=dict(zip(['tickets','cards','net'], q("select count(*), count(distinct card), sum(net) from T where items>0 and d>='2025-12-29'")[0]))
O['q4tot']=dict(zip(['tickets','net'], q("select count(*), sum(net) from T where items>0 and d between '2025-10-06' and '2025-12-14'")[0]))
O['staff']=q("select count(*) from staff")[0][0]
m=json.load(open(APP+'media.json')); w=json.load(open(APP+'web.json'))
em=[c for c in m['crm'] if c['ch']=='email' and c['d']>='2026-01-01' and c['dlv']>5000]
mm=collections.defaultdict(lambda:[0,0,0])
for c in em: k=c['d'][:7]; mm[k][0]+=c['dlv']; mm[k][1]+=c['rev'] or 0; mm[k][2]+=c['unsub'] or 0
O['email_monthly']=[dict(m=k,dlv=v[0],rev=v[1],unsub=v[2]) for k,v in sorted(mm.items())]
grp=[]
for lab,f in [('VIP & Diamond emails',lambda c: re.search(r'vip|diam',c['name'],re.I)),('Store-offer emails',lambda c: re.search(r'offline',c['name'],re.I) and not re.search(r'vip|diam',c['name'],re.I)),('Mass emails',lambda c: not re.search(r'vip|diam|offline',c['name'],re.I))]:
    s=[c for c in em if f(c)]; grp.append(dict(g=lab,n=len(s),dlv=sum(c['dlv'] for c in s),rev=sum(c['rev'] for c in s),unsub=sum(c['unsub'] or 0 for c in s)))
sm=[c for c in m['crm'] if c['ch']=='sms' and c['d']>='2026-01-01' and c['dlv']>5000]
wa=[c for c in m['crm'] if c['ch']=='whatsapp' and c['d']>='2026-01-01']
grp.append(dict(g='SMS',n=len(sm),dlv=sum(c['dlv'] for c in sm),rev=sum(c['rev'] for c in sm),unsub=None))
grp.append(dict(g='WhatsApp',n=len(wa),dlv=sum(c['dlv'] for c in wa),rev=sum(c['rev'] for c in wa),unsub=None))
O['crm_groups']=grp
y=[r for r in m['crm_years'] if r['y']==2026]
O['crm_2026']=dict(rev=sum(r['rev'] for r in y), unsub=sum(r['unsub'] or 0 for r in y), email_sent=[r for r in y if r['ch']=='email'][0]['sent'])
mc=[c for c in w['campaigns'] if c.get('ins_rev') and c.get('rev')]
O['attr']=dict(n=len(mc), ins=sum(c['ins_rev'] for c in mc), ga=sum(c['rev'] for c in mc))
ch={c['ch']:c for c in w['channels']}
O['ga4']=dict(window=w['window'], rev=sum(c['rev'] for c in w['channels']), rev_ly=sum(c['rev_ly'] for c in w['channels']), s=sum(c['s'] for c in w['channels']), s_ly=sum(c['s_ly'] for c in w['channels']),
  ch=[dict(ch=c['ch'],rev=c['rev'],rev_ly=c['rev_ly'],s=c['s'],s_ly=c['s_ly']) for c in w['channels']])
O['as_of']='2026-12-14'
json.dump(O, open(APP+'insights.json','w'), separators=(',',':'), default=str)
print('wrote', APP + 'insights.json')
