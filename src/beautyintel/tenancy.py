"""Tenants, isolation and pseudonymisation.

Isolation model: every tenant has its own DuckDB file and its own HMAC key. No query can join two
tenants' customer data because they never share a database. Cross-tenant features (benchmarks) only
ever read the aggregate table each tenant publishes, through benchmark.py.
"""
from __future__ import annotations
import hashlib
import hmac
import os
import re
import secrets
from dataclasses import dataclass, field
from pathlib import Path

import duckdb
import yaml

from .config import settings

TENANT_ID = re.compile(r"^[a-z][a-z0-9_]{1,30}$")


@dataclass(frozen=True)
class Tenant:
    id: str
    name: str
    country: str = "FR"
    currency: str = "EUR"
    eshop_store_codes: tuple[int, ...] = ()
    benchmark_opt_in: bool = False
    params: dict = field(default_factory=dict)


def load_registry(path: Path | None = None) -> dict[str, Tenant]:
    path = path or settings().tenants_file
    raw = yaml.safe_load(Path(path).read_text()) or {}
    out = {}
    for tid, t in (raw.get("tenants") or {}).items():
        if not TENANT_ID.match(tid):
            raise ValueError(f"invalid tenant id {tid!r}")
        out[tid] = Tenant(id=tid, name=t["name"], country=t.get("country", "FR"), currency=t.get("currency", "EUR"),
                          eshop_store_codes=tuple(t.get("eshop_store_codes", [])), benchmark_opt_in=bool(t.get("benchmark_opt_in", False)),
                          params=t.get("params", {}) or {})
    return out


def get_tenant(tid: str) -> Tenant:
    reg = load_registry()
    if tid not in reg:
        raise KeyError(f"unknown tenant {tid!r}")
    return reg[tid]


def tenant_key(tid: str, create: bool = True) -> bytes:
    if not TENANT_ID.match(tid):
        raise ValueError("invalid tenant id")
    kd = settings().key_dir
    p = kd / f"{tid}.key"
    if not p.exists():
        if not create:
            raise FileNotFoundError(f"no key for tenant {tid}")
        kd.mkdir(parents=True, exist_ok=True)
        fd = os.open(p, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w") as f:
            f.write(secrets.token_hex(32))
    return bytes.fromhex(p.read_text().strip())


def make_pid(key: bytes):
    def pid(x: str | None) -> str | None:
        if x is None:
            return None
        x = x.strip()
        if not x:
            return None
        return hmac.new(key, x.encode(), hashlib.sha256).hexdigest()[:20]
    return pid


def warehouse_path(tid: str) -> Path:
    if not TENANT_ID.match(tid):
        raise ValueError("invalid tenant id")
    return settings().data_dir / tid / "warehouse.duckdb"


def connect(tid: str, read_only: bool = False, with_pid: bool = False) -> duckdb.DuckDBPyConnection:
    p = warehouse_path(tid)
    if read_only and not p.exists():
        raise FileNotFoundError(f"tenant {tid} has no warehouse yet")
    p.parent.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect(str(p), read_only=read_only)
    if with_pid:
        con.create_function("pid", make_pid(tenant_key(tid)), ["VARCHAR"], "VARCHAR", null_handling="special")
    if not read_only:
        con.execute("create schema if not exists raw; create schema if not exists core; create schema if not exists ops")
    return con
