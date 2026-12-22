"""The ten cross-data findings on the app's first page: tills, customer file, loyalty tiers, CRM campaigns and GA4.

Every date comes from what is loaded:
  season      last year's October to December days
  year        this year's tills up to the last day loaded before December
  this season everything after that
A year-on-year comparison uses only days whose same weekday last year (364 days earlier) is loaded too. Returns None
when a source is missing, so the app keeps its previous file. Aggregates only."""
from __future__ import annotations

import collections
import datetime as dt
import json
import re
from pathlib import Path

from .weekly import ESHOP


def build(con, out: Path, excluded: tuple[int, ...] = ()) -> dict | None:
    files = [Path(out) / "media.json", Path(out) / "web.json"]
    has_tiers = con.execute("select count(*) from information_schema.tables where table_schema = 'raw' and table_name = 'crm_profile'").fetchone()[0]
    if not has_tiers or not all(f.exists() for f in files):
        return None
    media, web = (json.loads(f.read_text(encoding="utf-8")) for f in files)
    q = lambda s: con.execute(s).fetchall()
    as_of = q("select as_of from core.run_meta")[0][0]
    ly, year = as_of.year - 1, str(as_of.year)
    season_end = dt.date.fromisocalendar(as_of.year, 1, 1) - dt.timedelta(days=1)   # the last ISO week of last year is complete
    d0, d1 = q(f"select min(txn_date), max(txn_date) from core.transaction where txn_date between '{ly}-10-01' and '{season_end}'")[0]
    if d0 is None:
        return None
    y0, y1 = q(f"select min(txn_date), max(txn_date) from core.transaction where txn_date > '{d1}' and txn_date < '{year}-11-30'")[0]
    quiet = f"{year}-09-01"
    if y0 is None or str(as_of) <= f"{year}-11-30":
        return None
    con.execute("create or replace temp table loaded as select distinct txn_date d from core.transaction")
    con.execute(f"create or replace temp table pace_days as select d from loaded where d > '{y1}' and d - 364 in (from loaded)")
    con.execute(f"create or replace temp table oct_days as select d from loaded where d between '{year}-10-05' and least(date '{y1}', date '{year}-10-31') and d - 364 in (from loaded)")
    con.execute(f"create or replace temp table nov_days as select d from loaded where d between '{year}-11-01' and '{y1}' and d - 364 in (from loaded)")
    p0, p1 = q("select min(d), max(d) from pace_days")[0]
    # gift cards are not merchandise: the tenant's excluded brands
    con.execute("create or replace temp table gift_card_brand as select unnest(?::int[]) brand_code", [list(excluded)])
    con.execute("""create or replace temp view L as select ticket_id ticket, txn_date d, store_code store, card_pid card, retek_id retek, designation des, brand,
        diffusion diff, axe, famille fam, qty, amount_ttc amt, promo_flag flag, coalesce(brand_code in (from gift_card_brand), false) gift_card from core.transaction_line""")
    con.execute("""create or replace temp table T as select ticket, any_value(d) d, any_value(store) store, any_value(card) card,
        sum(amt) filter (where not gift_card) net, sum(amt) filter (where not gift_card and flag = 0 and amt > 0) gross, sum(amt) filter (where not gift_card and flag = -1) disc,
        bool_or(flag = -1) promo, bool_or(diff = 'PRESTATIONS INSTITUT' and amt > 0) inst, count(*) filter (where flag = 0 and qty > 0 and amt > 0 and not gift_card) items from L group by ticket""")

    # ---- 4. customer tables ----
    con.execute(f"""create or replace temp table staff as select card from T where card is not null and items>0 and d between '{y0}' and '{y1}' group by 1 having count(*)>=45""")
    con.execute(f"""create or replace temp table T2 as select *, case when d between '{d0}' and '{d1}' then 'q4' when d between '{y0}' and '{y1}' then 'y26'
     when d > '{y1}' then 'x26' else 'other' end per, store in {ESHOP} eshop from T where items>0 and card is not null and card not in (select card from staff)""")
    con.execute(f"""create or replace temp table C as select card,
     count(*) filter (where per='q4') q4_t, sum(net) filter (where per='q4') q4_net, sum(gross) filter (where per='q4') q4_gross, sum(disc) filter (where per='q4') q4_disc,
     count(*) filter (where per='q4' and eshop) q4_e,
     count(*) filter (where per='y26') y_t, count(distinct d) filter (where per='y26') y_days, sum(net) filter (where per='y26') y_net, sum(gross) filter (where per='y26') y_gross, sum(disc) filter (where per='y26') y_disc,
     count(*) filter (where per='y26' and eshop) y_e, count(*) filter (where per='y26' and not eshop) y_s, bool_or(inst and per='y26') y_inst,
     min(d) filter (where per='y26') y_first, max(d) filter (where per='y26') y_last,
     count(*) filter (where per='x26') x_t, sum(net) filter (where per='x26') x_net
     from T2 group by 1""")
    con.execute(f"""create or replace temp table N as with x as (select card, d, row_number() over (partition by card order by d) rn from (select distinct card, d from T2 where per='y26'))
     select a.card, a.d fst, b.d snd from x a left join x b on a.card=b.card and b.rn=2 where a.rn=1 and a.d between date '{y0}' + 7 and date '{y1}' - 182 and a.card in (select card from C where q4_t=0)""")
    con.execute(f"""create or replace temp table NF as select n.card, n.fst, n.snd, l.brand, l.axe, sum(l.amt) a from N n join T2 t on t.card=n.card and t.d=n.fst
      join L l on l.ticket=t.ticket where l.flag=0 and l.amt>0 and not l.gift_card group by all""")

    con.execute(f"""create or replace temp table HS as select card, store from (select card, store, count(*) n from T2 where per='q4' group by 1,2) qualify row_number() over (partition by card order by n desc, store)=1""")
    con.execute(f"""create or replace temp table SR as select h.store, count(*) n, avg((c.y_t>0)::int) ret, avg(c.q4_t) v, sum(c.q4_net) q4net, avg((c.q4_t=1)::int) one from HS h join C c using(card) where h.store not in {ESHOP} group by 1 having count(*)>=500""")
    con.execute(f"""create or replace temp table G as select t.card, bool_or(l.fam ilike '%COFFRET%') gift from T2 t join L l using(ticket) where t.per='q4' and l.flag=0 and l.amt>0 group by 1""")
    con.execute(f"""create or replace temp table SRx as with b as (select h.store, least(c.q4_t,3) v, (c.y_t>0)::int r, c.q4_net from HS h join C c using(card) where h.store not in {ESHOP}),
     e as (select v, avg(r) er from b group by 1)
     select store, count(*) n, avg(r) ret, avg(er) exp, avg(r)-avg(er) lift, sum(q4_net)/count(*) val from b join e using(v) group by 1 having count(*)>=500""")
    con.execute(f"create or replace temp table NFb as select * from NF qualify row_number() over (partition by card order by a desc)=1")
    con.execute(f"create or replace temp table tier1 as select card_pid card, any_value(tier) tier from raw.crm_profile where tier is not null and card_pid is not null group by 1")
    con.execute(f"create or replace temp table cust1 as select card_pid card, any_value(preferred_store) pstore from raw.crm_customer where card_pid is not null group by 1")

    # ---- 5. outputs ----
    O={}
    # new customer return curve, cumulative by day 0..180 step 7
    tot=q(f"select count(*) from N")[0][0]
    O['new_curve']={'n':tot,'pts':[[k, q(f"select avg(coalesce(snd-fst<={k},false)::int) from N")[0][0]] for k in range(0,183,7)]}
    # Q4'25 cohort: cumulative share back by date in 2026 (weekly)
    con.execute(f"create or replace temp table QF as select card, y_first from C where q4_t>0")
    n=q(f"select count(*) from QF")[0][0]
    O['q4_curve']={'n':n,'pts':[[str(d), v] for d,v in q(f"""with w as (select unnest(generate_series(date '{y0}' + 6, date '{y1}' + 2, interval 7 day))::date d)
      select d, (select count(*) from QF where y_first<=w.d)/{n} from w order by d""")]}
    O['q4_groups']=[dict(g=g,n=a,r=b,q4=c,y=e) for g,a,b,c,e in q(f"""select g, count(*), avg((y_t>0)::int), avg(q4_net), avg(coalesce(y_net,0)) from (
      select *, case when q4_t=1 then '1 visit' when q4_t=2 then '2 visits' else '3+ visits' end g from C where q4_t>0
      union all select *, case when q4_e=0 then 'Store only' when q4_e=q4_t then 'E-shop only' else 'Store + e-shop' end from C where q4_t>0
      union all select c.*, case when g.gift then 'Gift sets, 1 visit' else 'Own use, 1 visit' end from C c join G g using(card) where c.q4_t=1) group by 1""")]
    O['q4']=dict(zip(['n','net','back','back_net','dec','any'], q(f"select count(*), sum(q4_net), count(*) filter (where y_t>0), sum(q4_net) filter (where y_t>0), count(*) filter (where x_t>0), count(*) filter (where y_t>0 or x_t>0) from C where q4_t>0")[0]))
    O['q4_onevisit_gone']=dict(zip(['n','net'], q(f"select count(*), sum(q4_net) from C where q4_t=1 and coalesce(y_t,0)=0")[0]))
    O['ret_value']=q(f"select avg(y_net) from C where q4_t>0 and y_t>0")[0][0]
    # Dec pacing by channel and daily
    O['pace']=[dict(p=p,ch='E-shop' if e else 'Stores',t=t,net=nt,gross=g,disc=d) for p,e,t,nt,g,d in q(f"""select case when d > '{d1}' then 'ty' else 'ly' end, store in {ESHOP}, count(*), sum(net), sum(gross), sum(disc)
      from T where (d in (from pace_days) or d + 364 in (from pace_days)) group by all order by all""")]
    O['pace_daily']=[dict(i=i,ty=a,ly=b) for i,a,b in q(f"""with x as (select case when d > '{d1}' then d - date '{p0}' else d + 364 - date '{p0}' end i, d > '{d1}' ty, sum(net) n from T where (d in (from pace_days) or d + 364 in (from pace_days)) group by all)
      select i, sum(n) filter (where ty), sum(n) filter (where not ty) from x group by 1 order by 1""")]
    # last year's tills hold only tickets with a promotion before December, so these two compare promotion tickets on both sides
    for name in ('oct', 'nov'):
        O['pace_' + name]=[dict(p=p,ch='E-shop' if e else 'Stores',net=nt) for p,e,nt in q(f"""select case when d > '{d1}' then 'ty' else 'ly' end, store in {ESHOP}, sum(net) from T where promo and (d in (from {name}_days) or d + 364 in (from {name}_days)) group by all order by all""")]
    # how much a promotion-tickets comparison differs from the full one, on the days where both are possible
    O['promo_basis']=dict(zip(['all','promo'], q("""select sum(net) filter (where d in (from pace_days)) / sum(net) filter (where d + 364 in (from pace_days)) - 1,
      sum(net) filter (where promo and d in (from pace_days)) / sum(net) filter (where promo and d + 364 in (from pace_days)) - 1 from T""")[0]))
    # customer structure 2026
    O['days']=[dict(k=k,n=a,net=b) for k,a,b in q(f"select least(y_days,5), count(*), sum(y_net) from C where y_t>0 group by 1 order by 1")]
    O['conc']=dict(zip(['p1','p5','p10','p20','bottom50','n','net'], q(f"""with r as (select y_net, ntile(100) over (order by y_net desc) p from C where y_t>0 and y_net>0) select sum(y_net) filter (where p<=1)/sum(y_net), sum(y_net) filter (where p<=5)/sum(y_net), sum(y_net) filter (where p<=10)/sum(y_net), sum(y_net) filter (where p<=20)/sum(y_net), sum(y_net) filter (where p>50)/sum(y_net), count(*), sum(y_net) from r""")[0]))
    O['omni']=[dict(g=g,n=a,net=b,avg=c,visits=d,med=e) for g,a,b,c,d,e in q(f"select case when y_e=0 then 'Store only' when y_s=0 then 'E-shop only' else 'Store + e-shop' end, count(*), sum(y_net), avg(y_net), avg(y_t), median(y_net) from C where y_t>0 group by 1 order by 4 desc")]
    O['omni_tier']=[dict(t=t,n=a,r=b) for t,a,b in q(f"select t.tier, count(*), avg((y_e>0 and y_s>0)::int) from C c join tier1 t using(card) where y_t>0 and t.tier in ('Privilege Member','Privilege VIP','Privilege Diamond') group by 1 order by 3")]
    O['inst']=[dict(i=i,n=a,avg=b,visits=c) for i,a,b,c in q(f"select coalesce(y_inst,false), count(*), avg(y_net), avg(y_t) from C where y_s>0 group by 1")]
    r180="avg(coalesce(snd-fst<=180,false)::int)"
    O['gate_axe']=[dict(k=k,n=a,r=b) for k,a,b in q(f"select axe, count(*), {r180} r from NFb group by 1 having count(*)>3000 order by r desc")]
    O['gate_brand']=[dict(k=k,n=a,r=b) for k,a,b in q(f"select brand, count(*), {r180} r from NFb group by 1 having count(*)>5000 order by r desc")]
    O['first_inst']=[dict(i=i,n=a,r=b) for i,a,b in q(f"select t.inst, count(*), {r180} from N n join (select card,d,bool_or(inst) inst from T2 group by 1,2) t on t.card=n.card and t.d=n.fst group by 1")]
    O['rep_value']=dict(zip(['n','after','first'], q(f"select count(*), avg(c.y_net - f.net), avg(f.net) from N n join C c using(card) join (select card,d,sum(net) net from T2 group by 1,2) f on f.card=n.card and f.d=n.fst where n.snd-n.fst<=180")[0]))
    O['quiet']=[dict(t=t,n=a,q=b,net=c,never=d,avg=e,days=f) for t,a,b,c,d,e,f in q(f"""select t.tier, count(*), count(*) filter (where c.y_t>0 and c.y_last<'{quiet}' and coalesce(c.x_t,0)=0),
      sum(c.y_net) filter (where c.y_t>0 and c.y_last<'{quiet}' and coalesce(c.x_t,0)=0), count(*) filter (where coalesce(c.y_t,0)=0 and coalesce(c.x_t,0)=0),
      avg(c.y_net) filter (where c.y_t>0 and c.y_last<'{quiet}' and coalesce(c.x_t,0)=0), median(date '{as_of}'-c.y_last) filter (where c.y_t>0 and c.y_last<'{quiet}' and coalesce(c.x_t,0)=0)
      from tier1 t left join C c using(card) where t.tier in ('Privilege VIP','Privilege Diamond') group by 1""")]
    O['store']=dict(zip(['n','p10','p25','p50','p75','p90','min','max'], q(f"select count(*), quantile_cont(lift,0.1), quantile_cont(lift,0.25), median(lift), quantile_cont(lift,0.75), quantile_cont(lift,0.9), min(lift), max(lift) from SRx")[0]))
    O['store_gap']=dict(zip(['stores','cust'], q(f"with p as (select quantile_cont(lift,0.25) p25, median(lift) md from SRx) select count(*), sum((md-lift)*n) from SRx, p where lift<p25")[0]))
    O['store_rows']=[dict(st=s,n=a,ret=b,exp=c,lift=d) for s,a,b,c,d in q(f"select store,n,ret,exp,lift from SRx order by lift desc")]
    O['store_hist']=[dict(b=b,n=a) for b,a in q(f"select floor(lift*100/2.5)*2.5 b, count(*) from SRx group by 1 order by 1")]
    O['reach']=dict(zip(['n','net','tot','totnet'], q(f"""select count(*) filter (where d.card is null and k.card is null), sum(coalesce(y_net,0)+coalesce(x_net,0)) filter (where d.card is null and k.card is null), count(*), sum(coalesce(y_net,0)+coalesce(x_net,0))
      from C c left join (select distinct card_pid card from raw.crm_profile) d using(card) left join cust1 k using(card) where y_t>0 or x_t>0""")[0]))
    O['underrec']=dict(zip(['n','net','vip_med'], q(f"select count(*) filter (where t.tier='Privilege Member' and y_net>=800), sum(y_net) filter (where t.tier='Privilege Member' and y_net>=800), median(y_net) filter (where t.tier='Privilege VIP' and y_t>0) from C c join tier1 t using(card)")[0]))
    O['pstore']=q(f"""with s as (select card, store, count(*) n from T2 where per='y26' group by 1,2 qualify row_number() over (partition by card order by n desc, store)=1)
      select count(*), avg((s.store=k.pstore)::int) from s join cust1 k using(card) where k.pstore is not null""")[0]
    O['totals']=dict(zip(['tickets','cards','net'], q(f"select count(*), count(distinct card), sum(net) from T where items>0 and d > '{d1}'")[0]))
    O['q4tot']=dict(zip(['tickets','net'], q(f"select count(*), sum(net) from T where items>0 and d between '{d0}' and '{d1}'")[0]))
    O['staff']=q(f"select count(*) from staff")[0][0]
    m=media; w=web
    em=[c for c in m['crm'] if c['ch']=='email' and c['d']>=year and c['dlv']>5000]
    mm=collections.defaultdict(lambda:[0,0,0])
    for c in em: k=c['d'][:7]; mm[k][0]+=c['dlv']; mm[k][1]+=c['rev'] or 0; mm[k][2]+=c['unsub'] or 0
    O['email_monthly']=[dict(m=k,dlv=v[0],rev=v[1],unsub=v[2]) for k,v in sorted(mm.items())]
    grp=[]
    for lab,f in [('VIP & Diamond emails',lambda c: re.search(r'vip|diam',c['name'],re.I)),('Store-offer emails',lambda c: re.search(r'offline',c['name'],re.I) and not re.search(r'vip|diam',c['name'],re.I)),('Mass emails',lambda c: not re.search(r'vip|diam|offline',c['name'],re.I))]:
        s=[c for c in em if f(c)]; grp.append(dict(g=lab,n=len(s),dlv=sum(c['dlv'] for c in s),rev=sum(c['rev'] for c in s),unsub=sum(c['unsub'] or 0 for c in s)))
    sm=[c for c in m['crm'] if c['ch']=='sms' and c['d']>=year and c['dlv']>5000]
    wa=[c for c in m['crm'] if c['ch']=='whatsapp' and c['d']>=year]
    grp.append(dict(g='SMS',n=len(sm),dlv=sum(c['dlv'] for c in sm),rev=sum(c['rev'] for c in sm),unsub=None))
    grp.append(dict(g='WhatsApp',n=len(wa),dlv=sum(c['dlv'] for c in wa),rev=sum(c['rev'] for c in wa),unsub=None))
    O['crm_groups']=grp
    y=[r for r in m['crm_years'] if r['y']==int(year)]
    O['crm_2026']=dict(rev=sum(r['rev'] for r in y), unsub=sum(r['unsub'] or 0 for r in y), email_sent=[r for r in y if r['ch']=='email'][0]['sent'])
    mc=[c for c in w['campaigns'] if c.get('ins_rev') and c.get('rev')]
    O['attr']=dict(n=len(mc), ins=sum(c['ins_rev'] for c in mc), ga=sum(c['rev'] for c in mc))
    ch={c['ch']:c for c in w['channels']}
    O['ga4']=dict(window=w['window'], rev=sum(c['rev'] for c in w['channels']), rev_ly=sum(c['rev_ly'] for c in w['channels']), s=sum(c['s'] for c in w['channels']), s_ly=sum(c['s_ly'] for c in w['channels']),
      ch=[dict(ch=c['ch'],rev=c['rev'],rev_ly=c['rev_ly'],s=c['s'],s_ly=c['s_ly']) for c in w['channels']])

    O['as_of'] = str(as_of)
    O['window'] = dict(new_from=str(y0 + dt.timedelta(days=7)), new_to=str(y1 - dt.timedelta(days=182)), season_from=str(d0), season_to=str(d1), year_from=str(y0), year_to=str(y1), pace_from=str(p0), pace_to=str(p1), quiet_since=quiet)
    return O
