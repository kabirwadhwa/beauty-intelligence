"""Platform control database: API keys, audience requests, the shared external knowledge base and the benchmark
cohort. It never holds customer-level data.

SQLite in WAL mode, because these are small transactional tables used by several processes at once (the API, the
scheduled jobs, the CLI). DuckDB lets a single process write and locks the others out.
"""
from __future__ import annotations
import datetime as dt
import hashlib
import secrets
import sqlite3
from contextlib import contextmanager

from .config import settings

ROLES = ("viewer", "analyst", "admin")   # per tenant; platform admins use tenant '*'

SCHEMA = """
create table if not exists api_key(key_hash text primary key, tenant text not null, role text not null, label text,
  created_at text not null default (datetime('now')), expires_at text, revoked_at text);
create table if not exists kb_observation(id text primary key, type text, date text, retailer text, brand text, product text,
  regular_price real, promo_price real, discount_pct real, mechanic text, channel text, subject text, source_url text,
  note text, country text, created_by text, created_at text not null default (datetime('now')));
create index if not exists kb_date on kb_observation(date desc);
create table if not exists benchmark_contribution(tenant text, period text, metric text, dim text, value real,
  contributed_at text not null default (datetime('now')), primary key (tenant, period, metric, dim));
create table if not exists audience_request(id text primary key, tenant text not null, name text, filters text, status text,
  to_contact integer, requested_by text, requested_at text not null default (datetime('now')), result text);
create index if not exists request_tenant on audience_request(tenant, status);
"""


@contextmanager
def connect():
    """One transaction: committed on success, rolled back on error, always closed."""
    p = settings().control_db
    p.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(p, timeout=10)
    con.row_factory = sqlite3.Row
    try:
        con.execute("pragma journal_mode = wal")
        con.executescript(SCHEMA)
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
    finally:
        con.close()


def _h(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def create_key(tenant: str, role: str, label: str = "", days: int | None = None) -> str:
    if role not in ROLES:
        raise ValueError(f"role must be one of {ROLES}")
    if days is not None and days < 1:
        raise ValueError("days must be 1 or more")
    key = "bi_" + secrets.token_urlsafe(32)
    expires = (dt.datetime.now(dt.UTC) + dt.timedelta(days=days)).strftime("%Y-%m-%d %H:%M:%S") if days else None
    with connect() as con:
        con.execute("insert into api_key(key_hash, tenant, role, label, expires_at) values (?,?,?,?,?)", [_h(key), tenant, role, label, expires])
    return key  # shown once, stored only as a hash


def revoke_key(key: str) -> bool:
    """Takes the key itself, or the first 8+ characters of its hash as shown by list_keys. True if one was revoked."""
    with connect() as con:
        if key.startswith("bi_"):
            cur = con.execute("update api_key set revoked_at = datetime('now') where key_hash = ? and revoked_at is null", [_h(key)])
        elif len(key) >= 8 and all(ch in "0123456789abcdef" for ch in key):
            cur = con.execute("update api_key set revoked_at = datetime('now') where substr(key_hash, 1, ?) = ? and revoked_at is null", [len(key), key])
        else:
            raise ValueError("give the key, or at least 8 characters of its id from key-list")
        return cur.rowcount > 0


def list_keys(tenant: str | None = None) -> list[dict]:
    with connect() as con:
        return [dict(r) for r in con.execute("""select substr(key_hash, 1, 12) id, tenant, role, label, created_at, expires_at, revoked_at from api_key
            where ? is null or tenant = ? order by created_at""", [tenant, tenant])]


def resolve_key(key: str) -> tuple[str, str] | None:
    if not key or not key.startswith("bi_"):
        return None
    with connect() as con:
        r = con.execute("""select tenant, role from api_key where key_hash = ? and revoked_at is null
            and (expires_at is null or expires_at > datetime('now'))""", [_h(key)]).fetchone()
    return (r["tenant"], r["role"]) if r else None
