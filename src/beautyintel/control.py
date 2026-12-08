"""Platform control database: API keys, the shared external knowledge base and the benchmark cohort.
It never holds customer-level data."""
from __future__ import annotations
import hashlib
import secrets

import duckdb

from .config import settings

ROLES = ("viewer", "analyst", "admin")   # per tenant; platform admins use tenant '*'


def connect(read_only: bool = False) -> duckdb.DuckDBPyConnection:
    p = settings().control_db
    p.parent.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect(str(p), read_only=read_only and p.exists())
    if not read_only:
        con.execute("""create table if not exists api_key(key_hash varchar primary key, tenant varchar, role varchar, label varchar,
            created_at timestamp default current_timestamp, revoked_at timestamp);
          create table if not exists kb_observation(id varchar primary key, type varchar, date date, retailer varchar, brand varchar, product varchar,
            regular_price double, promo_price double, discount_pct double, mechanic varchar, channel varchar, subject varchar, source_url varchar,
            note varchar, country varchar, created_by varchar, created_at timestamp default current_timestamp);
          create table if not exists benchmark_contribution(tenant varchar, period varchar, metric varchar, dim varchar, value double,
            contributed_at timestamp default current_timestamp, primary key (tenant, period, metric, dim));
          create table if not exists audience_request(id varchar primary key, tenant varchar, name varchar, filters json, status varchar,
            to_contact bigint, requested_by varchar, requested_at timestamp default current_timestamp, result json);""")
    return con


def _h(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def create_key(tenant: str, role: str, label: str = "") -> str:
    if role not in ROLES:
        raise ValueError(f"role must be one of {ROLES}")
    key = "bi_" + secrets.token_urlsafe(32)
    con = connect()
    con.execute("insert into api_key(key_hash, tenant, role, label) values (?,?,?,?)", [_h(key), tenant, role, label])
    con.close()
    return key  # shown once, stored only as a hash


def revoke_key(key: str) -> None:
    con = connect()
    con.execute("update api_key set revoked_at = current_timestamp where key_hash = ?", [_h(key)])
    con.close()


def resolve_key(key: str) -> tuple[str, str] | None:
    if not key or not key.startswith("bi_"):
        return None
    con = connect()
    r = con.execute("select tenant, role from api_key where key_hash = ? and revoked_at is null", [_h(key)]).fetchone()
    con.close()
    return r
