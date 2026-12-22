"""The weekly job in one command: load every new file in a folder, rebuild, publish, write the app data.

Files are recognised by their contents, not their names. A file whose hash is already in the load log is skipped,
so the job can run on a folder that keeps growing and can be run again after a failure."""
from __future__ import annotations
import csv
from pathlib import Path

from . import pipeline
from .ingest import ValidationError, asw, crm, pbi, profile, sha256
from .tenancy import connect, get_tenant


def _head(path: Path) -> list[str]:
    with open(path, newline="", encoding="utf-8-sig", errors="replace") as f:
        return next(csv.reader(f), [])


def _loaded(con) -> set[str]:
    has = con.execute("select count(*) from information_schema.tables where table_schema = 'ops' and table_name = 'load_log'").fetchone()[0]
    return {r[0] for r in con.execute("select sha256 from ops.load_log").fetchall()} if has else set()


def refresh(tid: str, inbox: str | Path, app: str | Path | None = None, log=print) -> dict:
    get_tenant(tid)
    inbox = Path(inbox)
    if not inbox.is_dir():
        raise FileNotFoundError(f"no folder {inbox}")
    loaded, skipped, failed = [], [], []
    con = connect(tid, with_pid=True)
    try:
        seen = _loaded(con)

        def take(path: Path, job) -> None:
            if sha256(path) in seen:
                skipped.append(path.name); return
            try:
                job(); loaded.append(str(path.relative_to(inbox))); log(f"loaded {path.name}")
            except Exception as e:   # each loader has already rolled back
                failed.append({"file": str(path.relative_to(inbox)), "error": str(e)})

        for d in sorted(inbox.rglob("Detail.csv")):
            rapport = d.with_name("Rapport IT.csv")
            if rapport.exists():
                batch = d.parent.name.replace(" ", "") if d.parent != inbox else sha256(d)[:12]
                take(d, lambda: asw.load(con, d, rapport, batch))
            else:
                failed.append({"file": str(d.relative_to(inbox)), "error": "Rapport IT.csv is missing next to it"})
        for f in sorted(inbox.rglob("*.xlsx")):
            if not f.name.startswith("~$"):
                take(f, lambda: pbi.load(con, f))
        for f in sorted(inbox.rglob("*.csv")):
            if f.name in ("Detail.csv", "Rapport IT.csv"):
                continue
            head = _head(f)
            if crm.INSIDER["rfm_status"] in head:
                take(f, lambda: crm.load(con, f))
            elif "Card Number" in head:
                take(f, lambda: profile.load(con, f))
            else:
                failed.append({"file": str(f.relative_to(inbox)), "error": "not a file type this job knows"})
    finally:
        con.close()
    if failed and not loaded:
        raise ValidationError(f"nothing loaded: {failed}")
    out = {"loaded": loaded, "skipped": skipped, "failed": failed, "run": pipeline.build(tid, log=log)}
    if app:
        from . import appdata
        out["app_data"] = appdata.build(tid, app)
    return out
