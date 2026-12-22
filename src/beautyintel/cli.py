"""Command line: `bi <command>`. Run `bi -h` for the list."""
from __future__ import annotations
import argparse
import json
import sys
from datetime import date

from . import benchmark, control, kb, pipeline
from .ingest import asw, crm, pbi, profile
from .tenancy import connect, get_tenant


def main(argv=None):
    ap = argparse.ArgumentParser(prog="bi")
    sp = ap.add_subparsers(dest="cmd", required=True)
    a = sp.add_parser("ingest-asw"); a.add_argument("tenant"); a.add_argument("--detail", required=True); a.add_argument("--rapport", required=True); a.add_argument("--batch", required=True)
    a = sp.add_parser("ingest-daily"); a.add_argument("tenant"); a.add_argument("files", nargs="+")
    a = sp.add_parser("ingest-crm"); a.add_argument("tenant"); a.add_argument("file")
    a = sp.add_parser("ingest-profile", help="customer profile export: loyalty tier, or the list of reachable cards"); a.add_argument("tenant"); a.add_argument("files", nargs="+")
    a = sp.add_parser("refresh", help="weekly job: load what is new in a folder, rebuild, and write the app data"); a.add_argument("tenant"); a.add_argument("inbox"); a.add_argument("--app", help="folder for the app's data files")
    a = sp.add_parser("app-data", help="write the web app's data files"); a.add_argument("tenant"); a.add_argument("out"); a.add_argument("--only", nargs="*")
    a = sp.add_parser("check", help="what is loaded, what is missing, which weeks have no last year"); a.add_argument("tenant")
    a = sp.add_parser("key-list"); a.add_argument("--tenant")
    a = sp.add_parser("run", help="rebuild model and decisions"); a.add_argument("tenant"); a.add_argument("--set", nargs="*", default=[], help="KEY=VALUE parameter overrides")
    a = sp.add_parser("export"); a.add_argument("tenant"); a.add_argument("--per-store", type=int, default=25)
    a = sp.add_parser("fulfil", help="build files for pending audience requests"); a.add_argument("tenant")
    a = sp.add_parser("measure"); a.add_argument("tenant"); a.add_argument("log"); a.add_argument("--days", type=int, default=28)
    a = sp.add_parser("override"); a.add_argument("tenant"); a.add_argument("axe"); a.add_argument("--famille"); a.add_argument("--days", type=int)
    a = sp.add_parser("key-create"); a.add_argument("tenant", help="tenant id, or * for platform"); a.add_argument("role", choices=control.ROLES); a.add_argument("--label", default=""); a.add_argument("--days", type=int, help="expires after this many days")
    a = sp.add_parser("key-revoke"); a.add_argument("key", help="the key, or its id from key-list")
    a = sp.add_parser("benchmark-contribute"); a.add_argument("tenant"); a.add_argument("period"); a.add_argument("date_from"); a.add_argument("date_to")
    a = sp.add_parser("benchmark-show"); a.add_argument("period"); a.add_argument("--tenant")
    a = sp.add_parser("kb-import"); a.add_argument("file")
    a = sp.add_parser("insider-check", help="check Insider credentials without changing anything")
    a = sp.add_parser("insider-push", help="write this run's decisions onto Insider profiles"); a.add_argument("tenant"); a.add_argument("--dry-run", action="store_true"); a.add_argument("--limit", type=int); a.add_argument("--request", help="audience request id to push instead of the whole run")
    a = sp.add_parser("insider-analytics", help="pull Insider campaign and journey results (read-only keys)"); a.add_argument("tenant", nargs="?")
    a.add_argument("--from", dest="d_from"); a.add_argument("--to", dest="d_to"); a.add_argument("--channels", default="email,architect", help="email,sms,architect")
    a.add_argument("--sms-ids", default="", help="comma-separated SMS campaign ids"); a.add_argument("--check", action="store_true"); a.add_argument("--dry-run", action="store_true")
    a = sp.add_parser("insider-csv", help="no API key: write CSVs per action for Insider's segment upload (holdout left out)"); a.add_argument("tenant"); a.add_argument("--request")
    a = sp.add_parser("insider-import", help="no API key: load analytics exports from the Insider panel (xlsx/csv)"); a.add_argument("tenant"); a.add_argument("files", nargs="+")
    a.add_argument("--from", dest="d_from", help="only for exports without a send date per campaign"); a.add_argument("--to", dest="d_to"); a.add_argument("--channel", help="email, sms, whatsapp, journey... (default: from file name or a Channel column)")
    a = sp.add_parser("media-import", help="load Meta Ads / Google Ads / GA4 exports (csv or xlsx)"); a.add_argument("tenant"); a.add_argument("files", nargs="+")
    a.add_argument("--platform", choices=["meta", "google_ads", "ga4"], help="default: detected from the headers")
    a = sp.add_parser("meta-snapshot", help="build the app's ads.json from saved replies of Meta's Ads connector, checked against GA4 and the tills"); a.add_argument("tenant"); a.add_argument("folder"); a.add_argument("--out", default="web/data/ads.json"); a.add_argument("--save", action="store_true", help="also store the daily campaign rows in ops.media_daily")
    a = sp.add_parser("ga4-plan", help="print the Supermetrics GA4 queries for a season window"); a.add_argument("date_from"); a.add_argument("date_to"); a.add_argument("--channel-field", default="sessionDefaultChannelGrouping"); a.add_argument("--crm-source")
    a = sp.add_parser("ga4-snapshot", help="build the app's web.json from saved Supermetrics GA4 replies"); a.add_argument("folder"); a.add_argument("date_from"); a.add_argument("date_to"); a.add_argument("--property", required=True); a.add_argument("--name", default=""); a.add_argument("--insider", help="media.json with Insider campaigns (crm) to join on name"); a.add_argument("--out", default="web/data/web.json")
    a = sp.add_parser("synthetic", help="generate a synthetic retailer's source files"); a.add_argument("out"); a.add_argument("--customers", type=int, default=3000); a.add_argument("--seed", type=int, default=1)
    x = ap.parse_args(argv)
    out = None
    if x.cmd == "ingest-asw":
        get_tenant(x.tenant); con = connect(x.tenant, with_pid=True); out = asw.load(con, x.detail, x.rapport, x.batch); con.close()
    elif x.cmd == "ingest-daily":
        get_tenant(x.tenant); con = connect(x.tenant, with_pid=True); out = [pbi.load(con, f) for f in x.files]; con.close()
    elif x.cmd == "ingest-crm":
        get_tenant(x.tenant); con = connect(x.tenant, with_pid=True); out = crm.load(con, x.file); con.close()
    elif x.cmd == "ingest-profile":
        get_tenant(x.tenant); con = connect(x.tenant, with_pid=True); out = [profile.load(con, f) for f in x.files]; con.close()
    elif x.cmd == "refresh":
        from .refresh import refresh
        out = refresh(x.tenant, x.inbox, x.app)
    elif x.cmd == "app-data":
        from . import appdata
        out = appdata.build(x.tenant, x.out, x.only)
    elif x.cmd == "check":
        from .quality import report
        con = connect(x.tenant, read_only=True); out = report(con); con.close()
    elif x.cmd == "key-list":
        out = control.list_keys(x.tenant)
    elif x.cmd == "run":
        out = pipeline.build(x.tenant, dict(s.split("=", 1) for s in x.set))
    elif x.cmd == "export":
        out = pipeline.export(x.tenant, per_store=x.per_store)
    elif x.cmd == "fulfil":
        out = pipeline.fulfil_pending(x.tenant)
    elif x.cmd == "measure":
        out = pipeline.measure(x.tenant, x.log, x.days)
    elif x.cmd == "override":
        pipeline.set_usage_override(x.tenant, x.axe, x.famille, x.days, by="cli"); out = "saved; applies on next run"
    elif x.cmd == "key-create":
        out = {"key": control.create_key(x.tenant, x.role, x.label, x.days), "note": "shown once; store it in your secret manager"}
    elif x.cmd == "key-revoke":
        out = "revoked" if control.revoke_key(x.key) else "no active key matches"
    elif x.cmd == "benchmark-contribute":
        out = benchmark.contribute(x.tenant, x.period, x.date_from, x.date_to)
    elif x.cmd == "benchmark-show":
        out = benchmark.cohort(x.period, x.tenant)
    elif x.cmd == "kb-import":
        n, errs = kb.import_csv(x.file); out = {"imported": n, "errors": errs[:50]}
    elif x.cmd == "insider-check":
        from .connectors.insider import InsiderClient
        out = InsiderClient().check()
    elif x.cmd == "insider-push":
        from .connectors.insider import InsiderClient, user_payload
        where = "true"
        if x.request:
            where = pipeline.request_where(x.tenant, x.request)
        rows = pipeline.insider_rows(x.tenant, where, x.limit)
        res = InsiderClient().upsert([user_payload(r) for r in rows], dry_run=x.dry_run) if rows else None
        camp = rows[0]["campaign"] if rows else ""
        if res: pipeline.log_activation(x.tenant, "insider", camp, res.users_sent, res.users_failed, x.dry_run, x.request or "")
        out = {"campaign": camp, "users": len(rows), "test": sum(r["grp"] == "test" for r in rows), "holdout": sum(r["grp"] == "holdout" for r in rows),
               "dry_run": x.dry_run, "sent": res.users_sent if res else 0, "failed": res.users_failed if res else 0, "requests": res.requests if res else 0,
               "errors": res.errors if res else []}
    elif x.cmd == "insider-analytics":
        from datetime import date, timedelta
        from .connectors.insider_analytics import InsiderAnalytics, pull
        ia = InsiderAnalytics()
        if x.check:
            out = ia.check()
        else:
            if not x.tenant: raise SystemExit("tenant required")
            get_tenant(x.tenant)
            d_to = date.fromisoformat(x.d_to) if x.d_to else date.today() - timedelta(days=1)
            d_from = date.fromisoformat(x.d_from) if x.d_from else d_to - timedelta(days=29)
            if d_from > d_to: raise SystemExit("--from is after --to")
            rows, status = pull(ia, d_from, d_to, [c.strip() for c in x.channels.split(",") if c.strip()],
                                [i.strip() for i in x.sms_ids.split(",") if i.strip()])
            saved = 0 if x.dry_run else pipeline.save_campaign_results(x.tenant, rows)
            out = {"from": d_from, "to": d_to, "status": status, "rows": len(rows), "saved": saved, "dry_run": x.dry_run,
                   "revenue": round(sum(r["revenue"] or 0 for r in rows if r["source"] != "insider_architect"), 2)}
    elif x.cmd == "insider-csv":
        from .config import settings
        from .connectors.insider_files import segment_files
        get_tenant(x.tenant)
        where = "true"
        if x.request:
            where = pipeline.request_where(x.tenant, x.request)
        rows = pipeline.insider_rows(x.tenant, where, with_ids=True)
        as_of = rows[0]["as_of"] if rows else "none"
        files = segment_files(rows, settings().export_dir / x.tenant / "insider", as_of)
        pipeline.log_activation(x.tenant, "insider_csv", rows[0]["campaign"] if rows else "", sum(f["users"] for f in files), 0, False, x.request or "")
        out = {"files": files, "holdout_left_out": sum(r["grp"] == "holdout" for r in rows)}
    elif x.cmd == "insider-import":
        from datetime import date
        from .connectors.insider_files import read_report
        get_tenant(x.tenant)
        d_from = date.fromisoformat(x.d_from) if x.d_from else None
        d_to = date.fromisoformat(x.d_to) if x.d_to else d_from
        rows, per = [], {}
        for f in x.files:
            r = read_report(f, d_from, d_to, x.channel); rows += r; per[f] = len(r)
        out = {"files": per, "saved": pipeline.save_campaign_results(x.tenant, rows),
               "revenue": round(sum(r["revenue"] or 0 for r in rows if r["name"] != "Overall"), 2)}
    elif x.cmd == "media-import":
        from .connectors.media_files import read_media
        get_tenant(x.tenant)
        rows, per = [], {}
        for f in x.files:
            r = read_media(f, x.platform); rows += r
            days = [i["day"] for i in r if i["day"]]
            per[f] = {"platform": r[0]["platform"] if r else None, "rows": len(r), "from": min(days) if days else None, "to": max(days) if days else None,
                      "spend": round(sum(i["spend"] or 0 for i in r), 2), "revenue": round(sum(i["revenue"] or 0 for i in r), 2),
                      "warning": None if days else "no Day column: export with a daily breakdown"}
        out = {"files": per, "saved": pipeline.save_media(x.tenant, rows)}
    elif x.cmd == "meta-snapshot":
        from pathlib import Path
        from .connectors.meta_ads import build_snapshot, entities, media_rows
        get_tenant(x.tenant); con = connect(x.tenant, read_only=True)
        try:
            A = build_snapshot(x.folder, con)
        finally:
            con.close()
        Path(x.out).parent.mkdir(parents=True, exist_ok=True); Path(x.out).write_text(json.dumps(A, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        out = {"out": x.out, "from": A["from"], "to": A["to"], "campaigns": len(A["campaigns"]), "ads": len(A["ads"]), "blind_days": len(A["blind"]["days"])}
        if x.save:
            out["saved"] = pipeline.save_media(x.tenant, media_rows(entities((Path(x.folder) / "campaign_daily.json").read_text(encoding="utf-8"))))
    elif x.cmd == "synthetic":
        from .synthetic import generate
        out = generate(x.out, customers=x.customers, seed=x.seed)
    elif x.cmd == "ga4-plan":
        from .connectors.ga4_supermetrics import query_plan
        out = query_plan(date.fromisoformat(x.date_from), date.fromisoformat(x.date_to), x.channel_field, x.crm_source)
    elif x.cmd == "ga4-snapshot":
        from pathlib import Path
        from .connectors.ga4_supermetrics import build_snapshot, load_folder
        ins = json.loads(Path(x.insider).read_text()).get("crm", []) if x.insider else []
        W = build_snapshot(load_folder(Path(x.folder)), property_id=x.property, property_name=x.name,
                           start=date.fromisoformat(x.date_from), end=date.fromisoformat(x.date_to), insider=ins)
        Path(x.out).parent.mkdir(parents=True, exist_ok=True); Path(x.out).write_text(json.dumps(W, ensure_ascii=False, separators=(",", ":")))
        out = {"out": x.out, "sections": [k for k in ("monthly", "daily", "channels", "devices", "cities", "brands", "campaigns") if k in W],
               "campaigns_matched_to_insider": sum(1 for c in W.get("campaigns", []) if c["ins_rev"] is not None)}
    print(json.dumps(out, indent=2, default=str))


if __name__ == "__main__":
    sys.exit(main())
