"""External market knowledge base, shared by all tenants and written only by platform admins.
It stores observations (price, promo depth, dates, subject lines), not copies of others' creative."""
from __future__ import annotations
import csv
import datetime as dt
import re
import secrets

from .control import connect

TYPES = ("price", "promo", "email", "subject")
FIELDS = ("type", "date", "retailer", "brand", "product", "regular_price", "promo_price", "discount_pct", "mechanic", "channel",
          "subject", "source_url", "note", "country")


def validate(o: dict) -> dict:
    x = {k: (o.get(k) if o.get(k) not in ("", None) else None) for k in FIELDS}
    if x["type"] not in TYPES: raise ValueError(f"type must be one of {TYPES}")
    if not x["retailer"]: raise ValueError("retailer is required")
    x["date"] = dt.date.fromisoformat(str(x["date"])) if x["date"] else dt.date.today()
    for k in ("regular_price", "promo_price", "discount_pct"):
        if x[k] is not None:
            x[k] = float(x[k])
            if x[k] < 0: raise ValueError(f"{k} must be positive")
    if x["discount_pct"] is None and x["regular_price"] and x["promo_price"] and x["promo_price"] <= x["regular_price"]:
        x["discount_pct"] = round((1 - x["promo_price"] / x["regular_price"]) * 100, 1)
    if x["discount_pct"] is not None and x["discount_pct"] > 100: raise ValueError("discount_pct must be at most 100")
    if x["source_url"] and not re.match(r"^https://", x["source_url"]): raise ValueError("source_url must start with https://")
    for k in ("retailer", "brand", "product", "mechanic", "channel", "subject", "note", "country"):
        if x[k] is not None: x[k] = str(x[k])[:600]
    return x


def _insert(con, x: dict, by: str) -> str:
    oid = "k" + secrets.token_hex(6)
    x = dict(x, date=x["date"].isoformat())
    con.execute(f"insert into kb_observation(id, {', '.join(FIELDS)}, created_by) values (?, {', '.join('?' * len(FIELDS))}, ?)", [oid, *[x[k] for k in FIELDS], by])
    return oid


def add(o: dict, by: str = "") -> str:
    x = validate(o)
    with connect() as con:
        return _insert(con, x, by)


def import_csv(path: str, by: str = "import") -> tuple[int, list[str]]:
    ok, errors = 0, []
    with open(path, newline="", encoding="utf-8-sig") as f, connect() as con:
        for i, row in enumerate(csv.DictReader(f), start=2):
            try:
                _insert(con, validate(row), by); ok += 1
            except (ValueError, TypeError) as e:
                errors.append(f"line {i}: {e}")
    return ok, errors


def search(q: str = "", type_: str | None = None, limit: int = 200) -> list[dict]:
    sql = "select * from kb_observation where 1=1"; args: list = []
    if type_: sql += " and type = ?"; args.append(type_)
    if q:
        text = " || ' ' || ".join(f"coalesce({c}, '')" for c in ("retailer", "brand", "product", "subject", "mechanic", "note"))
        sql += f" and instr(lower({text}), ?) > 0"; args.append(q.lower())
    sql += " order by date desc, created_at desc limit ?"; args.append(int(limit))
    with connect() as con:
        return [dict(r) for r in con.execute(sql, args)]


def discount_depth() -> list[dict]:
    with connect() as con:
        return [dict(r) for r in con.execute("""select retailer, count(*) observations, avg(discount_pct) avg_discount, max(discount_pct) max_discount
            from kb_observation where discount_pct is not null group by 1 order by 3 desc""")]
