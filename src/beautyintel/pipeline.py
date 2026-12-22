"""Build, decide, export, measure and fulfil audience requests for one tenant."""
from __future__ import annotations
import datetime as dt
import json
import re
from importlib import resources
from pathlib import Path

from . import control, serving
from .config import settings
from .quality import report as quality_report
from .tenancy import Tenant, connect, get_tenant

DEFAULTS = {"CAMPAIGN": "xmas26", "AS_OF": "null", "BACK_DAYS": 30, "LAPSE_DAYS": 180, "SECOND_VISIT_MAX_DAYS": 90,
            "DUE_AHEAD_DAYS": 21, "OVERDUE_MAX_DAYS": 60, "STAFF_TICKETS": 20, "HOLDOUT_PCT": 10, "SPEND_CAP": 1500, "TICKET_CAP": 500,
            "GIFT_SET_SHARE": 0.3, "EXCLUDED_BRAND_CODES": "-1"}


def params(t: Tenant, override: dict | None = None) -> dict:
    p = dict(DEFAULTS)
    p.update({k.upper(): v for k, v in (t.params or {}).items()})
    p.update({k.upper(): v for k, v in (override or {}).items()})
    p["ESHOP"] = ",".join(str(int(x)) for x in t.eshop_store_codes) or "-1"
    for k, v in p.items():  # values are numbers, ints lists, or a safe campaign key: nothing else reaches SQL
        if k == "CAMPAIGN" and not re.fullmatch(r"[A-Za-z0-9_-]{1,40}", str(v)):
            raise ValueError("bad campaign key")
        if k == "AS_OF" and v != "null":
            p[k] = f"date '{dt.date.fromisoformat(str(v))}'"
        elif k in ("ESHOP", "EXCLUDED_BRAND_CODES"):
            if not re.fullmatch(r"-?\d+(,-?\d+)*", str(v)):
                raise ValueError(f"bad list for {k}")
        elif k not in ("CAMPAIGN", "AS_OF") and not re.fullmatch(r"\d+(\.\d+)?", str(v)):
            raise ValueError(f"bad number for {k}")
    return p


def _sql(name: str, p: dict) -> list[str]:
    text = resources.files("beautyintel.sql").joinpath(name).read_text()
    text = re.sub(r":([A-Z_]+):", lambda m: str(p[m.group(1)]), text)
    stmts = []
    for chunk in text.split(";"):
        body = "\n".join(l for l in chunk.splitlines() if not l.strip().startswith("--")).strip()
        if body:
            stmts.append(body)
    return stmts


def build(tid: str, override: dict | None = None, log=print) -> dict:
    t = get_tenant(tid)
    p = params(t, override)
    con = connect(tid)
    for f in ("canonical.sql", "decisions.sql"):
        for s in _sql(f, p):
            con.execute(s)
    log(f"{tid}: model built")
    con.execute("""create table if not exists ops.run_log(run_at timestamp default current_timestamp, as_of date, campaign varchar, recommendations bigint)""")
    as_of, camp = con.execute("select as_of, campaign_key from core.run_meta").fetchone()
    n = con.execute("select count(*) from core.recommendation").fetchone()[0]
    con.execute("insert into ops.run_log(as_of, campaign, recommendations) values (?,?,?)", [as_of, camp, n])
    quality = con.execute("select customers, base_rate, auc, top_decile_lift from core.model_quality").fetchone()
    checks = quality_report(con)
    serving.publish(con, tid)
    con.close()
    return {"as_of": str(as_of), "campaign": camp, "recommendations": n,
            "model": dict(zip(("tested_on", "base_rate", "auc", "top_decile_lift"), quality)), "data_warnings": checks["warnings"]}


def lit(path) -> str:
    """A path as the inside of a SQL string literal."""
    return str(path).replace("'", "''")


def export(tid: str, per_store: int = 25, where: str = "true", label: str | None = None) -> dict:
    """Write the activation files. `where` is built by audience_where() only, never from free text."""
    import openpyxl
    from openpyxl.styles import Font, PatternFill
    con = connect(tid, read_only=True)
    as_of = str(con.execute("select as_of from core.run_meta").fetchone()[0])
    out = settings().export_dir / tid
    out.mkdir(parents=True, exist_ok=True)
    tag = f"{label}_" if label else ""
    con.execute(f"""create temp view act as select r.*, r.store_code in (select store_code from core.store where channel='store'
        and last_seen >= (select as_of - 14 from core.run_meta)) store_open from core.recommendation r where reachable and ({where})""")
    files = {}
    files["crm_audience"] = out / f"{tag}crm_audience_{as_of}.csv"
    con.execute(f"""copy (select crm_user_id, crm_customer_id, action, reason, suggested_product, top_brand brand, rfm_status segment,
        case when store_open then store_code end store_code, round(score,2) priority_score, overall_rank from act where grp='test'
        order by overall_rank) to '{lit(files['crm_audience'])}' (header)""")
    files["holdout"] = out / f"{tag}holdout_{as_of}_DO_NOT_SEND.csv"
    con.execute(f"copy (select crm_user_id, crm_customer_id, action from act where grp='holdout' order by overall_rank) to '{lit(files['holdout'])}' (header)")
    H, F = Font(bold=True, color="FFFFFF"), PatternFill("solid", fgColor="73234A")
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Summary"
    ws.append([f"Store staff contact lists, as of {as_of}. Top {per_store} customers per store. Holdout customers are left out on purpose."]); ws.append([])
    ws.append(["Store", "Customers to contact", *[a.replace("_", " ").capitalize() for a in ACTIONS], "Expected sales in 30 days (€)"])
    for c in ws[3]: c.font, c.fill = H, F
    for r in con.execute(f"""select store_code, count(*), {', '.join(f"count(*) filter (where action='{a}')" for a in ACTIONS)}, round(sum(score)) from act where grp='test' and channel='store' and store_open group by 1 order by sum(score) desc""").fetchall():
        ws.append(list(r))
    ws2 = wb.create_sheet("Store lists")
    ws2.append(["Store", "Rank", "CRM customer id", "Segment", "Action", "Why", "Suggest", "Past spend (€)"])
    for c in ws2[1]: c.font, c.fill = H, F
    for r in con.execute(f"""select store_code, rn, crm_customer_id, rfm_status, action, reason, suggested_product, past_value from (
        select *, row_number() over (partition by store_code order by score desc, past_value desc) rn from act
        where grp='test' and channel='store' and store_open) where rn <= {int(per_store)} order by store_code, rn""").fetchall():
        ws2.append(list(r))
    ws2.auto_filter.ref = ws2.dimensions; ws2.freeze_panes = "A2"
    files["store_lists"] = out / f"{tag}store_lists_{as_of}.xlsx"; wb.save(files["store_lists"])
    files["decision_log"] = out / f"{tag}decision_log_{as_of}.parquet"
    con.execute(f"copy (select customer_key, action, channel, store_code, grp, score, past_value, as_of from core.recommendation where ({where})) to '{lit(files['decision_log'])}' (format parquet)")
    counts = con.execute("select count(*) filter (where grp='test'), count(*) filter (where grp='holdout') from act").fetchone()
    con.close()
    return {"as_of": as_of, "to_contact": counts[0], "holdout": counts[1], "files": {k: str(v) for k, v in files.items()}}


ACTIONS = ("second_visit", "christmas_comeback", "replenish", "win_back")
SEGMENTS = ("VIP", "LOYAL", "REGULAR", "ONE-OFFS", "NEW", "LAPSED", "INACTIVE", "(none)")
CHANNELS = ("store", "e-shop")
BANDS = (1, 2, 3, 4)
LABEL = re.compile(r"[\w &.'()/+-]{1,60}")   # brand and category names, accents included


def audience_where(f: dict) -> str:
    """Turn an audience request's filters into SQL using only allow-listed values and quoted literals.

    An unknown value is an error, never ignored: dropping a misspelt segment would widen the audience to everybody."""
    q = lambda s: "'" + str(s).replace("'", "''") + "'"
    unknown = set(f) - {"actions", "segments", "channels", "bands", "brand", "category", "reachable_only"}
    if unknown:
        raise ValueError(f"unknown filter: {', '.join(sorted(unknown))}")
    parts = []
    for key, col, allowed in (("actions", "action", ACTIONS), ("segments", "rfm_status", SEGMENTS), ("channels", "channel", CHANNELS), ("bands", "band", BANDS)):
        vals = f.get(key) or []
        bad = [v for v in vals if v not in allowed]
        if bad:
            raise ValueError(f"unknown {key}: {bad}; use {list(allowed)}")
        if vals:
            parts.append(f"{col} in ({','.join(str(v) if key == 'bands' else q(v) for v in vals)})")
    for key, col in (("brand", "top_brand"), ("category", "top_axe")):
        if f.get(key):
            if not LABEL.fullmatch(str(f[key])):
                raise ValueError(f"bad {key}")
            parts.append(f"{col} = {q(f[key])}")
    return " and ".join(parts) or "true"


def fulfil_request(tid: str, request: dict) -> dict:
    name = re.sub(r"[^A-Za-z0-9]+", "_", request.get("name", "audience")).strip("_")[:40] or "audience"
    return export(tid, where=audience_where(request.get("filters", {})), label=name)


def fulfil_pending(tid: str) -> list[dict]:
    """Build the files of every waiting request. One bad request is marked failed and does not hold up the others."""
    with control.connect() as c:
        todo = c.execute("select id, name, filters from audience_request where tenant = ? and status = 'requested' order by requested_at", [tid]).fetchall()
    out = []
    for r in todo:
        try:
            res, status = fulfil_request(tid, {"name": r["name"], "filters": json.loads(r["filters"])}), "ready"
        except Exception as e:
            res, status = {"error": str(e)}, "failed"
        with control.connect() as c:
            c.execute("update audience_request set status = ?, result = ? where id = ?", [status, json.dumps(res), r["id"]])
        out.append({"id": r["id"], "status": status, **res})
    return out


def request_where(tid: str, request_id: str) -> str:
    with control.connect() as c:
        r = c.execute("select filters from audience_request where id = ? and tenant = ?", [request_id, tid]).fetchone()
    if not r:
        raise ValueError("no such audience request for this tenant")
    return audience_where(json.loads(r["filters"]))


def measure(tid: str, decision_log: str | Path, days: int = 28) -> list[dict]:
    con = connect(tid, read_only=True)
    rows = con.execute(f"""with d as (select * from read_parquet(?)),
      m as (select max(as_of) a from d),
      p as (select t.card_pid, sum(t.net) net from core.transaction t, m where t.txn_date > m.a and t.txn_date <= m.a + {int(days)} group by 1),
      x as (select d.action, d.grp, count(*) n, avg((p.card_pid is not null)::int) rate, avg(coalesce(p.net,0)) rev,
                   var_samp((p.card_pid is not null)::int) vr, var_samp(coalesce(p.net,0)) vn from d left join p on p.card_pid = d.customer_key group by all)
      select t.action, t.n test_n, h.n holdout_n, t.rate test_rate, h.rate holdout_rate, t.rate - h.rate uplift,
        1.96 * sqrt(t.vr / t.n + h.vr / h.n) ci95, t.rev - h.rev incr_rev_per_customer, (t.rev - h.rev) * t.n incremental_revenue,
        1.96 * sqrt(t.vn / t.n + h.vn / h.n) * t.n incremental_revenue_ci95,
        (select max(txn_date) from core.transaction) - (select a from m) days_observed
      from x t join x h on t.action = h.action and t.grp = 'test' and h.grp = 'holdout' order by 1""", [str(decision_log)]).fetchall()
    cols = ["action", "test_n", "holdout_n", "test_rate", "holdout_rate", "uplift", "ci95", "incr_rev_per_customer", "incremental_revenue", "incremental_revenue_ci95", "days_observed"]
    con.close()
    out = [dict(zip(cols, r)) for r in rows]
    for r in out:  # say it in words, so nobody reads noise as lift
        r["significant"] = r["ci95"] is not None and abs(r["uplift"]) > r["ci95"]
    return out


def set_usage_override(tid: str, axe: str, famille: str | None, days: int | None, by: str = "") -> None:
    con = connect(tid)
    con.execute("create table if not exists ops.usage_override(axe varchar, famille varchar, days int, set_by varchar, set_at timestamp default current_timestamp)")
    con.execute("delete from ops.usage_override where axe=? and famille is not distinct from ?", [axe, famille])
    if days:
        if not 1 <= int(days) <= 730: raise ValueError("days must be 1..730")
        con.execute("insert into ops.usage_override(axe, famille, days, set_by) values (?,?,?,?)", [axe, famille, int(days), by])
    con.close()


def insider_rows(tid: str, where: str = "true", limit: int | None = None, with_ids: bool = False) -> list[dict]:
    """Reachable recommendations (test and holdout) as rows for the Insider connector."""
    con = connect(tid, read_only=True)
    lim = f"limit {int(limit)}" if limit else ""
    ids = ", (select first(c.crm_customer_id) from raw.crm_customer c where c.crm_user_id = r.crm_user_id) crm_customer_id, (select first(c.web_uuid) from raw.crm_customer c where c.crm_user_id = r.crm_user_id) web_uuid" if with_ids else ""
    cur = con.execute(f"""select r.crm_user_id{ids}, r.action, r.reason, r.suggested_product, r.top_brand brand, r.grp, r.score, r.as_of,
        case when r.store_code in (select store_code from core.store where channel = 'store' and last_seen >= (select as_of - 14 from core.run_meta))
             then r.store_code end store_code, m.campaign_key campaign
        from core.recommendation r, core.run_meta m where r.reachable and r.crm_user_id is not null and ({where}) order by r.overall_rank {lim}""")
    cols = [d[0] for d in cur.description]
    out = [dict(zip(cols, x)) for x in cur.fetchall()]
    con.close()
    return out


def log_activation(tid: str, destination: str, campaign: str, sent: int, failed: int, dry_run: bool, note: str = "") -> None:
    con = connect(tid)
    con.execute("""create table if not exists ops.activation_log(logged_at timestamp default current_timestamp, destination varchar, campaign varchar,
        users_sent bigint, users_failed bigint, dry_run boolean, note varchar)""")
    con.execute("insert into ops.activation_log(destination, campaign, users_sent, users_failed, dry_run, note) values (?,?,?,?,?,?)",
                [destination, campaign, sent, failed, dry_run, note])
    con.close()


CAMPAIGN_RESULT_COLS = ("source", "channel", "campaign_id", "name", "subject", "tags", "started", "period_from", "period_to",
                        "sent", "delivered", "opens", "clicks", "conversions", "revenue", "unsubscribes", "bounces", "raw")


def save_campaign_results(tid: str, rows: list[dict]) -> int:
    """Upsert channel results (Insider email/SMS/journeys...) into ops.campaign_result, keyed by source, campaign, channel, period."""
    con = connect(tid)
    con.execute("""create table if not exists ops.campaign_result(source varchar, channel varchar, campaign_id varchar, name varchar,
        subject varchar, tags varchar, started varchar, period_from date, period_to date, sent double, delivered double, opens double,
        clicks double, conversions double, revenue double, unsubscribes double, bounces double, raw varchar,
        pulled_at timestamp default current_timestamp)""")
    con.execute("begin")
    try:
        for r in rows:
            con.execute("delete from ops.campaign_result where source=? and campaign_id=? and channel=? and period_from=? and period_to=?",
                        [r["source"], r["campaign_id"], r["channel"], r["period_from"], r["period_to"]])
            con.execute(f"insert into ops.campaign_result({', '.join(CAMPAIGN_RESULT_COLS)}) values ({', '.join('?' * len(CAMPAIGN_RESULT_COLS))})",
                        [r.get(c) for c in CAMPAIGN_RESULT_COLS])
        con.execute("commit")
    except Exception:
        con.execute("rollback"); raise
    finally:
        con.close()
    return len(rows)


MEDIA_COLS = ("platform", "day", "campaign", "currency", "spend", "impressions", "clicks", "conversions", "revenue", "sessions", "file")


def save_media(tid: str, rows: list[dict]) -> int:
    """Upsert media rows into ops.media_daily, keyed by platform x day x campaign (re-importing a period replaces it)."""
    con = connect(tid)
    con.execute("""create table if not exists ops.media_daily(platform varchar, day date, campaign varchar, currency varchar, spend double,
        impressions double, clicks double, conversions double, revenue double, sessions double, file varchar, loaded_at timestamp default current_timestamp)""")
    con.execute("begin")
    try:
        for r in rows:
            con.execute("delete from ops.media_daily where platform=? and day is not distinct from ? and campaign=?", [r["platform"], r["day"], r["campaign"]])
            con.execute(f"insert into ops.media_daily({', '.join(MEDIA_COLS)}) values ({', '.join('?' * len(MEDIA_COLS))})", [r.get(c) for c in MEDIA_COLS])
        con.execute("commit")
    except Exception:
        con.execute("rollback"); raise
    finally:
        con.close()
    return len(rows)
