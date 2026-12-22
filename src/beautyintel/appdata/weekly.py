"""Sales by week and day, the audience cubes and the catalogue."""
from __future__ import annotations

from ..quality import promo_only_weeks, report
from . import packed, rows

ESHOP = "(select store_code from core.store where channel = 'e-shop')"
OPEN = "(select store_code from core.store, core.run_meta where channel = 'store' and last_seen >= as_of - 14)"
WK = "strftime({d}, '%G-W%V')"


def overview(con, tenant) -> dict:
    meta = rows(con, "select as_of, campaign_key campaign, built_at, season_from, season_to from core.run_meta")[0]
    return {"tenant": {"id": tenant.id, "name": tenant.name, "currency": tenant.currency}, **meta,
            "model": rows(con, f"""select (select count(*) from core.customer) customers, (select count(*) from core.customer where in_crm) customers_crm,
                (select count(*) from core.variant) variants, (select count(*) from core.variant_usage) variants_clock, (select count(*) from {OPEN}) stores_open,
                (select count(*) from core.transaction) transactions, (select count(*) from core.transaction_line) lines""")[0],
            "ranking": rows(con, "select * from core.model_quality")[0],
            "baseline": rows(con, "select rfm_status s, customers n, return_rate r from core.segment_baseline order by r desc"),
            "coverage": rows(con, """select case when src like 'asw:%' then 'Back-office extract' else 'Daily sales extract' end kind, split_part(src, ':', 2) file,
                min(txn_date) d0, max(txn_date) d1, count(distinct ticket_id) tickets, count(*) lines from core.transaction_line group by src order by d0"""),
            "checks": report(con)}


def matrix(con, sql: str, weeks: list[str], measures: list[str], limit: int | None = None, only: list | None = None) -> dict:
    """{keys, measure: [[value per week] per key]}, keys ordered by their latest full year of the first measure."""
    at = {w: i for i, w in enumerate(weeks)}
    data: dict = {}
    for r in con.execute(sql).fetchall():
        w, k, vals = r[0], r[1], r[2:]
        if w not in at or k in (None, ""):
            continue
        m = data.setdefault(k, [[None] * len(weeks) for _ in measures])
        for j, v in enumerate(vals):
            m[j][at[w]] = None if v is None else round(float(v))
    recent = max(0, len(weeks) - 12)
    if only is not None:
        data = {k: v for k, v in data.items() if k in only}
    keys = sorted(data, key=lambda k: (-sum(v or 0 for v in data[k][0][recent:]), str(k)))[:limit]
    return {"keys": keys, **{m: [data[k][j] for k in keys] for j, m in enumerate(measures)}}


def weeks(con) -> dict:
    W = WK.format(d="txn_date")
    full = rows(con, f"select {W} w, min(txn_date) d0, max(txn_date) d1 from core.transaction group by 1 having count(distinct txn_date) = 7 order by 1")
    ids = [r["w"] for r in full]
    partial = promo_only_weeks(con)
    for r in full:
        r["promo_only"] = r["w"] in partial
    # a comparison with a week holding promotion tickets only uses the promotion tickets of both weeks
    pairs = [(w, c) for n, w in enumerate(ids) for c in (f"{int(w[:4]) - 1}{w[4:]}", ids[n - 1] if n else None) if c in ids]
    like = sorted({x for p in pairs if partial & set(p) for x in p})
    promos: dict = {}
    for r in con.execute(f"""with d as (select ticket_id, retek_id, sum(amount_ttc) amt, any_value({W}) w from core.transaction_line where line_type = 'discount' and src like 'pbi:%' group by all),
          p as (select ticket_id, retek_id, arg_max(promo_id, abs(amount_ttc)) id, arg_max(promo_desc, abs(amount_ttc)) name from raw.pbi_line where promo_id is not null and promo_flag = -1 group by all)
          select w, any_value(p.name) n, count(distinct ticket_id) t, round(sum(amt)) disc from d join p using (ticket_id, retek_id)
          where w not in (select {W} from core.transaction_line where src like 'asw:%') group by w, p.id
          qualify row_number() over (partition by w order by sum(amt)) <= 25 order by w, disc""").fetchall():
        promos.setdefault(r[0], []).append([r[1], r[2], round(r[3])])
    best: dict = {}
    for r in con.execute(f"""select {WK.format(d='l.txn_date')} w, any_value(v.designation), any_value(v.brand), sum(l.qty) u, sum(l.amount_ttc) net from core.transaction_line l join core.variant v using (retek_id)
          where l.is_merch and l.line_type in ('sale', 'discount') group by w, retek_id qualify row_number() over (partition by w order by sum(l.amount_ttc) desc) <= 20 order by w, net desc""").fetchall():
        best.setdefault(r[0], []).append([r[1], r[2], round(r[3]), round(r[4])])
    dims = lambda ids, only="true", line="true", keys={}: {
        "channel": matrix(con, f"""select {W}, case when store_code in {ESHOP} then 'E-shop' else 'Stores' end, sum(net), sum(gross), sum(discount), count(*), count(distinct store_code), count(card_pid)
            from core.transaction where {only} group by all""", ids, ["net", "gross", "disc", "tickets", "stores", "card"]),
        "category": matrix(con, f"""select {W}, axe, sum(amount_ttc), sum(amount_ttc) filter (where line_type = 'sale'), sum(amount_ttc) filter (where line_type = 'discount')
            from core.transaction_line where is_merch and {line} group by all""", ids, ["net", "gross", "disc"], None if keys else 12, keys.get("category")),
        "brand": matrix(con, f"""select {W}, brand, sum(amount_ttc), sum(amount_ttc) filter (where line_type = 'sale'), sum(amount_ttc) filter (where line_type = 'discount'),
            sum(amount_ttc) filter (where store_code in {ESHOP}) from core.transaction_line where is_merch and {line} group by all""", ids, ["net", "gross", "disc", "eshop"], None if keys else 80, keys.get("brand")),
        "store": matrix(con, f"select {W}, store_code, sum(net), count(*) from core.transaction where store_code not in {ESHOP} and {only} group by all", ids, ["net", "tickets"])}
    main = dims(ids)
    return {
        "weeks": full, **main,
        "like": {"weeks": like, **dims(like, "has_promo", "ticket_id in (select ticket_id from core.transaction where has_promo)", {k: v["keys"] for k, v in main.items()})},
        "daily": {"cols": ["d", "net", "eshop", "tickets", "gross", "disc", "pnet", "ptickets"], "rows": [[str(r[0]), *(round(float(v or 0)) for v in r[1:])] for r in con.execute(
            f"select txn_date, sum(net), sum(net) filter (where store_code in {ESHOP}), count(*), sum(gross), sum(discount), sum(net) filter (where has_promo), count(*) filter (where has_promo) from core.transaction group by 1 order by 1").fetchall()]},
        "promos": {w: v for w, v in promos.items() if w in ids}, "products": {w: v for w, v in best.items() if w in ids}}


def audience_cube(con) -> dict:
    return packed(con, """with b as (select top_brand from core.recommendation group by 1 order by count(*) desc limit 40)
      select action a, rfm_status s, case when top_brand in (from b) then top_brand else 'OTHER BRANDS' end b, coalesce(top_axe, '?') x, channel c, (grp = 'test')::int t, reachable::int r, band q,
        count(*) n, sum(past_value) v, sum(score) e from core.recommendation group by all order by all""", ["a", "s", "b", "x", "c"])


def audience_stores(con) -> dict:
    return packed(con, f"""select store_code st, action a, rfm_status s, band q, count(*) n, sum(score) e from core.recommendation
      where reachable and grp = 'test' and channel = 'store' and store_code in {OPEN} group by all order by all""", ["st", "a", "s"])


def products(con) -> dict:
    cur = con.execute("""select v.designation d, v.brand b, v.axe x, v.famille f, v.size_value sz, v.size_unit su, v.is_set::int s, u.usage_days ud, round(v.units)::bigint units, round(v.net)::bigint net
      from core.variant v left join core.variant_usage u using (retek_id) where v.is_merch and coalesce(v.units, 0) > 0 order by v.net desc, v.retek_id""")
    cols = [d[0] for d in cur.description]
    return {"cols": cols, "rows": [list(r) for r in cur.fetchall()]}
