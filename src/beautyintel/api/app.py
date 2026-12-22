"""HTTP API. The tenant is taken from the API key, never from the request, so one retailer can never ask for
another's data. It opens only the published serving file (aggregates and product data): it has no path to
customer-level rows, and it keeps answering while a run rebuilds the warehouse."""
from __future__ import annotations
import datetime as dt
import json
import logging
import os
import secrets
import threading
import time
from contextlib import contextmanager
from typing import Annotated, Literal

import duckdb
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from .. import __version__, benchmark, control, kb, pipeline, serving

log = logging.getLogger("beautyintel.api")
app = FastAPI(title="Beauty Intelligence API", version=__version__)
app.add_middleware(GZipMiddleware, minimum_size=1024)
RANK = {"viewer": 0, "analyst": 1, "admin": 2}


class RateLimit:
    """Sliding one-minute window per caller, in memory (one process). Put a gateway limit in front when running several."""
    def __init__(self, per_minute: int):
        self.per_minute, self.hits, self.lock = per_minute, {}, threading.Lock()

    def wait(self, who: str) -> int:
        """0 if the call may go ahead, else the seconds to wait."""
        now = time.monotonic()
        with self.lock:
            if len(self.hits) > 10_000:
                self.hits = {k: v for k, v in self.hits.items() if v and now - v[-1] < 60}
            h = [t for t in self.hits.get(who, []) if now - t < 60]
            if len(h) >= self.per_minute:
                self.hits[who] = h
                return max(1, int(60 - (now - h[0])) + 1)
            self.hits[who] = [*h, now]
            return 0


limit = RateLimit(int(os.environ.get("BI_RATE_PER_MINUTE", "120")))
limit_failed = RateLimit(20)   # wrong keys, per address


@app.middleware("http")
async def envelope(request: Request, call_next):
    rid = secrets.token_hex(6)
    t0 = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        log.exception("request %s failed: %s %s", rid, request.method, request.url.path)
        response = JSONResponse({"detail": "internal error", "request_id": rid}, status_code=500)
    response.headers.update({"X-Request-Id": rid, "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store"})
    log.info("%s %s %s %d %.0fms", rid, request.method, request.url.path, response.status_code, (time.perf_counter() - t0) * 1000)
    return response


class Caller(BaseModel):
    tenant: str
    role: str

    @property
    def platform_admin(self) -> bool:
        return self.tenant == "*" and self.role == "admin"


def caller(request: Request, x_api_key: Annotated[str | None, Header()] = None) -> Caller:
    r = control.resolve_key(x_api_key or "")
    if not r:
        wait = limit_failed.wait(request.client.host if request.client else "?")
        if wait:
            raise HTTPException(429, "too many failed attempts", {"Retry-After": str(wait)})
        raise HTTPException(401, "invalid or missing API key")
    wait = limit.wait(x_api_key)
    if wait:
        raise HTTPException(429, "too many requests", {"Retry-After": str(wait)})
    return Caller(tenant=r[0], role=r[1])


def need(role: str):
    def dep(c: Caller = Depends(caller)) -> Caller:
        if RANK[c.role] < RANK[role]:
            raise HTTPException(403, f"needs role {role}")
        return c
    return dep


def tenant_of(c: Caller) -> str:
    if c.tenant == "*":
        raise HTTPException(400, "platform keys cannot read tenant data")
    return c.tenant


Viewer = Annotated[Caller, Depends(need("viewer"))]
Analyst = Annotated[Caller, Depends(need("analyst"))]
Admin = Annotated[Caller, Depends(need("admin"))]


def q(con, sql, args=()):
    cur = con.execute(sql, list(args)); cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


@contextmanager
def published(c: Caller):
    try:
        con = serving.connect(tenant_of(c))
    except FileNotFoundError:
        raise HTTPException(404, "no data loaded for this retailer yet")
    try:
        yield con
    finally:
        con.close()


@app.get("/health")
def health():
    return {"ok": True, "version": __version__}


@app.get("/v1/overview")
def overview(c: Viewer):
    with published(c) as con:
        meta = q(con, "select * from meta")[0]
        return {"as_of": str(meta["as_of"]), "campaign": meta["campaign"], "built_at": meta["built_at"],
                "loads": q(con, "select * from load_log order by loaded_at desc limit 50"),
                "counts": q(con, "select * from counts")[0], "model": q(con, "select * from model_quality")[0]}


class AudienceFilters(BaseModel):
    model_config = ConfigDict(extra="forbid")
    actions: list[str] = []
    segments: list[str] = []
    channels: list[str] = []
    bands: list[int] = []
    brand: str | None = None
    category: str | None = None


def count_audience(f: AudienceFilters, c: Caller) -> dict:
    try:
        where = pipeline.audience_where(f.model_dump())
    except ValueError as e:
        raise HTTPException(422, str(e))
    with published(c) as con:
        r = q(con, f"""select coalesce(sum(n) filter (where reachable and grp='test'), 0)::bigint to_contact, coalesce(sum(n) filter (where reachable and grp='holdout'), 0)::bigint holdout,
            coalesce(sum(n) filter (where not reachable), 0)::bigint not_reachable, round(sum(past_value) filter (where reachable and grp='test')) past_value,
            round(sum(expected) filter (where reachable and grp='test')) expected_sales_30d from audience_cube where {where}""")[0]
        r["by_segment"] = q(con, f"select rfm_status segment, sum(n)::bigint n from audience_cube where reachable and grp='test' and {where} group by 1 order by 2 desc")
    return r


@app.post("/v1/audiences/count")
def audience_count(f: AudienceFilters, c: Viewer):
    return count_audience(f, c)


class AudienceRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    filters: AudienceFilters


@app.post("/v1/audiences/requests", status_code=201)
def request_audience(body: AudienceRequest, c: Analyst):
    n = count_audience(body.filters, c)["to_contact"]
    if not n:
        raise HTTPException(422, "nobody matches these filters")
    rid = "a" + secrets.token_hex(6)
    with control.connect() as con:
        con.execute("insert into audience_request(id, tenant, name, filters, status, to_contact, requested_by) values (?,?,?,?,?,?,?)",
                    [rid, tenant_of(c), body.name, json.dumps(body.filters.model_dump()), "requested", n, c.role])
    return {"id": rid, "status": "requested", "to_contact": n}


@app.get("/v1/audiences/requests")
def list_requests(c: Viewer):
    with control.connect() as con:
        rows = [dict(r) for r in con.execute("select id, name, filters, status, to_contact, requested_at, result from audience_request where tenant = ? order by requested_at desc", [tenant_of(c)])]
    for r in rows:
        r["filters"] = json.loads(r["filters"])
        r["result"] = json.loads(r["result"]) if r["result"] else None
    return rows


@app.get("/v1/products")
def products(c: Viewer, qs: Annotated[str, Query(alias="q", max_length=80)] = "", axe: str | None = None,
             limit: Annotated[int, Query(ge=1, le=500)] = 50, offset: Annotated[int, Query(ge=0)] = 0):
    with published(c) as con:
        return q(con, """select * from product where (? = '' or contains(lower(designation), lower(?)) or contains(lower(brand), lower(?))) and (? is null or axe = ?)
            order by net desc nulls last, retek_id limit ? offset ?""", [qs, qs, qs, axe, axe, limit, offset])


class Override(BaseModel):
    axe: str = Field(min_length=1, max_length=60)
    famille: str | None = Field(default=None, max_length=60)
    days: int | None = Field(default=None, ge=1, le=730)


@app.put("/v1/products/usage-overrides")
def usage_override(o: Override, c: Admin):
    try:
        pipeline.set_usage_override(tenant_of(c), o.axe, o.famille, o.days, by=c.role)
    except duckdb.IOException:
        raise HTTPException(503, "a data run is in progress, try again in a minute", {"Retry-After": "60"})
    return {"ok": True, "applies": "next run"}


@app.get("/v1/purchase/daily")
def purchase_daily(c: Viewer, channel: Literal["store", "e-shop"] | None = None):
    with published(c) as con:
        return q(con, """select txn_date, sum(tickets)::bigint tickets, sum(card_tickets)::bigint card_tickets, round(sum(gross), 2) gross, round(sum(discount), 2) discount,
            round(sum(net), 2) net from daily where ? is null or channel = ? group by 1 order by 1""", [channel, channel])


@app.get("/v1/purchase/brands")
def purchase_brands(date_from: dt.date, date_to: dt.date, c: Viewer):
    if date_from > date_to:
        raise HTTPException(422, "date_from is after date_to")
    with published(c) as con:
        return q(con, """select brand, round(sum(gross), 2) gross, round(sum(discount), 2) discount, round(sum(net), 2) net from brand_daily
            where txn_date between ? and ? group by 1 order by net desc limit 100""", [date_from, date_to])


@app.get("/v1/benchmarks/{period}")
def benchmarks(period: str, c: Viewer):
    return benchmark.cohort(period, for_tenant=None if c.tenant == "*" else c.tenant)


@app.get("/v1/kb")
def kb_search(c: Viewer, qs: Annotated[str, Query(alias="q", max_length=80)] = "", type: str | None = None):
    return kb.search(qs, type)


@app.get("/v1/kb/discount-depth")
def kb_depth(c: Viewer):
    return kb.discount_depth()


class Observation(BaseModel):
    type: str
    date: str | None = None
    retailer: str
    brand: str | None = None
    product: str | None = None
    regular_price: float | None = None
    promo_price: float | None = None
    discount_pct: float | None = None
    mechanic: str | None = None
    channel: str | None = None
    subject: str | None = None
    source_url: str | None = None
    note: str | None = None
    country: str | None = None


@app.post("/v1/kb", status_code=201)
def kb_add(o: Observation, c: Admin):
    if not c.platform_admin:
        raise HTTPException(403, "only platform admins write the shared knowledge base")
    try:
        return {"id": kb.add(o.model_dump(), by="platform")}
    except ValueError as e:
        raise HTTPException(422, str(e))
