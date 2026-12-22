"""The web app's data files, built from one tenant's warehouse. Aggregates only: no customer id is ever written.

    bi app-data TENANT OUT_DIR

Weeks are ISO weeks. A week is compared with the same ISO week a year before, and only when both are complete.
"""
from __future__ import annotations
import datetime as dt
import decimal
import json
from pathlib import Path

from ..tenancy import connect, get_tenant


def cell(v):
    if v is None or isinstance(v, (bool, int, str)):
        return v
    if isinstance(v, (float, decimal.Decimal)):
        return round(float(v), 4)
    return str(v)


def rows(con, sql: str, args=()) -> list[dict]:
    cur = con.execute(sql, list(args)); cols = [d[0] for d in cur.description]
    return [dict(zip(cols, map(cell, r))) for r in cur.fetchall()]


def write(out: Path, name: str, obj) -> int:
    """Write next to the target and rename, so a page never loads half a file."""
    tmp = out / f".{name}.tmp"
    tmp.write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False, default=str), encoding="utf-8")
    tmp.replace(out / name)
    return (out / name).stat().st_size


def packed(con, sql: str, dims: list[str]) -> dict:
    """Rows as arrays, with text dimensions coded as positions in a list: a third of the size of a list of objects."""
    cur = con.execute(sql); cols = [d[0] for d in cur.description]
    code: dict[str, dict] = {d: {} for d in dims}
    out = []
    for r in cur.fetchall():
        out.append([code[c].setdefault(v, len(code[c])) if c in code else (round(float(v)) if isinstance(v, (float, decimal.Decimal)) else int(v)) for c, v in zip(cols, r)])
    return {"cols": cols, "dims": {d: list(v) for d, v in code.items()}, "rows": out}


def build(tid: str, out_dir: str | Path, only: list[str] | None = None) -> dict:
    from . import insights, journey, media, weekly
    t = get_tenant(tid)
    excluded = tuple(int(x) for x in str(t.params.get("excluded_brand_codes", "-1")).split(","))
    out = Path(out_dir); out.mkdir(parents=True, exist_ok=True)
    con = connect(tid, read_only=True)
    done = {}
    try:
        parts = {"overview": lambda: weekly.overview(con, t), "weeks": lambda: weekly.weeks(con), "audience_cube": lambda: weekly.audience_cube(con),
                 "audience_stores": lambda: weekly.audience_stores(con), "products": lambda: weekly.products(con), "usage_rules": lambda: rows(con, "select * from core.usage_rule"),
                 "media": lambda: media.build(con), "journey": lambda: journey.build(con), "insights": lambda: insights.build(con, out, excluded)}
        for name, make in parts.items():
            if only and name not in only:
                continue
            data = make()
            if data is None:
                done[name] = "skipped: its sources are not loaded"
                continue
            done[name] = write(out, name + ".json", data)
    finally:
        con.close()
    return done
