"""HTTP API. The tenant is taken from the API key, never from the request, so one retailer can never ask for
another's data. Only aggregates and product data are served; customer-level files leave via exports only."""
from __future__ import annotations
import json
import secrets
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field

from .. import __version__, benchmark, control, kb, pipeline
from ..tenancy import connect

app = FastAPI(title="Beauty Intelligence API", version=__version__)
RANK = {"viewer": 0, "analyst": 1, "admin": 2}


class Caller(BaseModel):
    tenant: str
    role: str

    @property
    def platform_admin(self) -> bool:
        return self.tenant == "*" and self.role == "admin"


def caller(x_api_key: Annotated[str | None, Header()] = None) -> Caller:
    r = control.resolve_key(x_api_key or "")
    if not r:
        raise HTTPException(401, "invalid or missing API key")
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


def q(con, sql, args=()):
    cur = con.execute(sql, list(args)); cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def wh(c: Caller):
    try:
        return connect(tenant_of(c), read_only=True)
    except FileNotFoundError:
        raise HTTPException(404, "no data loaded for this retailer yet")


@app.get("/health")
def health():
    return {"ok": True, "version": __version__}


@app.get("/v1/overview")
def overview(c: Caller = Depends(need("viewer"))):
    con = wh(c)
    out = {"as_of": str(con.execute("select as_of from core.run_meta").fetchone()[0]),
           "loads": q(con, "select kind, batch, file, rows, note, loaded_at from ops.load_log order by loaded_at desc limit 50"),
           "counts": q(con, """select (select count(*) from core.customer) customers, (select count(*) from core.customer where in_crm) customers_crm,
               (select count(*) from core.variant) variants, (select count(*) from core.variant_usage) variants_with_clock,
               (select count(*) from core.transaction) transactions""")[0]}
    con.close(); return out


class AudienceFilters(BaseModel):
    actions: list[str] = []
    segments: list[str] = []
    channels: list[str] = []
    brand: str | None = None
    category: str | None = None


@app.post("/v1/audiences/count")
def audience_count(f: AudienceFilters, c: Caller = Depends(need("viewer"))):
    try:
        where = pipeline.audience_where(f.model_dump())
    except ValueError as e:
        raise HTTPException(422, str(e))
    con = wh(c)
    r = q(con, f"""select count(*) filter (where reachable and grp='test') to_contact, count(*) filter (where reachable and grp='holdout') holdout,
        count(*) filter (where not reachable) not_reachable, round(sum(past_value) filter (where reachable and grp='test')) past_value
        from core.recommendation where {where}""")[0]
    r["by_segment"] = q(con, f"select rfm_status segment, count(*) n from core.recommendation where reachable and grp='test' and {where} group by 1 order by 2 desc")
    con.close(); return r


class AudienceRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    filters: AudienceFilters


@app.post("/v1/audiences/requests", status_code=201)
def request_audience(body: AudienceRequest, c: Caller = Depends(need("analyst"))):
    t = tenant_of(c)
    n = audience_count(body.filters, c)["to_contact"]
    rid = "a" + secrets.token_hex(6)
    con = control.connect()
    con.execute("insert into audience_request(id, tenant, name, filters, status, to_contact, requested_by) values (?,?,?,?,?,?,?)",
                [rid, t, body.name, json.dumps(body.filters.model_dump()), "requested", n, c.role])
    con.close()
    return {"id": rid, "status": "requested", "to_contact": n}


@app.get("/v1/audiences/requests")
def list_requests(c: Caller = Depends(need("viewer"))):
    con = control.connect()
    r = q(con, "select id, name, filters, status, to_contact, requested_at, result from audience_request where tenant = ? order by requested_at desc", [tenant_of(c)])
    con.close(); return r


@app.get("/v1/products")
def products(qs: Annotated[str, Query(alias="q", max_length=80)] = "", axe: str | None = None, limit: Annotated[int, Query(le=500)] = 50,
             c: Caller = Depends(need("viewer"))):
    con = wh(c)
    r = q(con, """select v.retek_id, v.designation, v.brand, v.axe, v.famille, v.size_value, v.size_unit, v.is_set, u.usage_days, u.usage_source, v.units, v.net
        from core.variant v left join core.variant_usage u using (retek_id) where v.is_merch
        and (? = '' or v.designation ilike '%' || ? || '%' or v.brand ilike '%' || ? || '%') and (? is null or v.axe = ?)
        order by v.net desc nulls last limit ?""", [qs, qs, qs, axe, axe, limit])
    con.close(); return r


class Override(BaseModel):
    axe: str
    famille: str | None = None
    days: int | None = Field(default=None, ge=1, le=730)


@app.put("/v1/products/usage-overrides")
def usage_override(o: Override, c: Caller = Depends(need("admin"))):
    pipeline.set_usage_override(tenant_of(c), o.axe, o.famille, o.days, by=c.role)
    return {"ok": True, "applies": "next run"}


@app.get("/v1/purchase/daily")
def purchase_daily(c: Caller = Depends(need("viewer"))):
    con = wh(c)
    r = q(con, """select txn_date, count(*) tickets, count(card_pid) card_tickets, round(sum(gross),2) gross, round(sum(discount),2) discount,
        round(sum(net),2) net from core.transaction group by 1 order by 1""")
    con.close(); return r


@app.get("/v1/purchase/brands")
def purchase_brands(date_from: str, date_to: str, c: Caller = Depends(need("viewer"))):
    con = wh(c)
    r = q(con, """select brand, round(sum(amount_ttc) filter (where line_type='sale'),2) gross, round(sum(amount_ttc) filter (where line_type='discount'),2) discount,
        round(sum(amount_ttc),2) net from core.transaction_line where is_merch and txn_date between ?::date and ?::date group by 1 order by net desc limit 100""",
          [date_from, date_to])
    con.close(); return r


@app.get("/v1/benchmarks/{period}")
def benchmarks(period: str, c: Caller = Depends(need("viewer"))):
    return benchmark.cohort(period, for_tenant=None if c.tenant == "*" else c.tenant)


@app.get("/v1/kb")
def kb_search(qs: Annotated[str, Query(alias="q", max_length=80)] = "", type: str | None = None, c: Caller = Depends(need("viewer"))):
    return kb.search(qs, type)


@app.get("/v1/kb/discount-depth")
def kb_depth(c: Caller = Depends(need("viewer"))):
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
def kb_add(o: Observation, c: Caller = Depends(need("admin"))):
    if not c.platform_admin:
        raise HTTPException(403, "only platform admins write the shared knowledge base")
    try:
        return {"id": kb.add(o.model_dump(), by="platform")}
    except ValueError as e:
        raise HTTPException(422, str(e))
