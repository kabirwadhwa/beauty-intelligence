"""Serving file, control database, weekly refresh, data checks and app data."""
import datetime as dt
import json
import re
import shutil
import threading

import pytest


def test_serving_file_has_no_customer_rows(env):
    from beautyintel import serving
    con = serving.connect("ret_a")
    cols = {r[0] for r in con.execute("select column_name from information_schema.columns").fetchall()}
    con.close()
    assert not cols & {"customer_key", "card_pid", "crm_user_id", "crm_customer_id", "web_uuid"}


def test_api_answers_while_the_warehouse_is_being_rebuilt(env):
    from fastapi.testclient import TestClient
    from beautyintel import control
    from beautyintel.api.app import app
    from beautyintel.tenancy import connect
    key = control.create_key("ret_a", "viewer")
    con = connect("ret_a")   # a run holds the warehouse open for writing
    try:
        assert TestClient(app).get("/v1/overview", headers={"x-api-key": key}).status_code == 200
    finally:
        con.close()


def test_unknown_filters_are_refused_not_ignored(env):
    from fastapi.testclient import TestClient
    from beautyintel import control
    from beautyintel.api.app import app
    c, h = TestClient(app), {"x-api-key": control.create_key("ret_a", "analyst")}
    assert c.post("/v1/audiences/count", json={"segments": ["VIPS"]}, headers=h).status_code == 422
    assert c.post("/v1/audiences/count", json={"segment": ["VIP"]}, headers=h).status_code == 422
    everyone = c.post("/v1/audiences/count", json={}, headers=h).json()["to_contact"]
    parts = [c.post("/v1/audiences/count", json={"bands": [b]}, headers=h).json()["to_contact"] for b in (1, 2, 3, 4)]
    assert sum(parts) == everyone > 0


def test_bad_dates_are_422(env):
    from fastapi.testclient import TestClient
    from beautyintel import control
    from beautyintel.api.app import app
    c, h = TestClient(app), {"x-api-key": control.create_key("ret_a", "viewer")}
    assert c.get("/v1/purchase/brands?date_from=x&date_to=2026-12-01", headers=h).status_code == 422
    assert c.get("/v1/purchase/brands?date_from=2026-12-02&date_to=2026-12-01", headers=h).status_code == 422


def test_rate_limit():
    from beautyintel.api.app import RateLimit
    r = RateLimit(3)
    assert [r.wait("a") for _ in range(3)] == [0, 0, 0]
    assert 0 < r.wait("a") <= 61 and r.wait("b") == 0


def test_keys_expire_and_revoke(env):
    from beautyintel import control
    k = control.create_key("ret_a", "viewer", "temp", days=1)
    assert control.resolve_key(k) == ("ret_a", "viewer")
    with control.connect() as con:
        con.execute("update api_key set expires_at = '2020-01-01 00:00:00' where label = 'temp'")
    assert control.resolve_key(k) is None
    k2 = control.create_key("ret_a", "viewer", "by-id")
    kid = next(x["id"] for x in control.list_keys("ret_a") if x["label"] == "by-id")
    assert control.revoke_key(kid) and control.resolve_key(k2) is None and not control.revoke_key(kid)


def test_control_takes_concurrent_writers(env):
    from beautyintel import kb
    errors = []
    def work(i):
        try:
            kb.add({"type": "price", "retailer": f"Shop {i}", "regular_price": 10})
        except Exception as e:
            errors.append(e)
    ts = [threading.Thread(target=work, args=(i,)) for i in range(12)]
    [t.start() for t in ts]; [t.join() for t in ts]
    assert not errors and len(kb.search("shop ")) == 12


def test_one_bad_request_does_not_block_the_queue(env):
    from beautyintel import control, pipeline
    with control.connect() as con:
        con.execute("insert into audience_request(id, tenant, name, filters, status) values ('bad','ret_b','x','{\"actions\":[\"nope\"]}','requested'), ('good','ret_b','y','{}','requested')")
    assert {r["id"]: r["status"] for r in pipeline.fulfil_pending("ret_b")} == {"bad": "failed", "good": "ready"}


def test_date_gaps():
    from beautyintel.quality import date_gaps
    d = dt.date
    assert date_gaps([d(2026, 1, 1), d(2026, 1, 2), d(2026, 1, 5)]) == [(d(2026, 1, 3), d(2026, 1, 4))]


def test_refresh_loads_once_and_writes_app_data(env, tmp_path):
    from beautyintel import refresh
    (env / "tenants.yaml").write_text((env / "tenants.yaml").read_text() + "  ret_e: {name: Retailer E, eshop_store_codes: [1050]}\n")
    inbox = tmp_path / "inbox"
    shutil.copytree(env / "src" / "ret_a", inbox / "W1")
    (inbox / "notes.csv").write_text("hello,world\n1,2\n")
    app = tmp_path / "app"
    r = refresh.refresh("ret_e", inbox, app, log=lambda *_: None)
    assert sorted(r["loaded"]) == ["W1/Detail.csv", "W1/customers.csv"] and [f["file"] for f in r["failed"]] == ["notes.csv"]
    again = refresh.refresh("ret_e", inbox, None, log=lambda *_: None) if not (inbox / "notes.csv").unlink() else None
    assert again["loaded"] == [] and len(again["skipped"]) == 2
    weeks = json.loads((app / "weeks.json").read_text())
    n = len(weeks["weeks"])
    assert n and all(len(v) == n for v in weeks["channel"]["net"])
    cube = json.loads((app / "audience_cube.json").read_text())
    assert cube["cols"][-3:] == ["n", "v", "e"]
    for f in app.glob("*.json"):   # no card, pseudonym or CRM id in anything the app loads
        text = f.read_text()
        assert not re.search(r"\b999\d{10}\b|\"[0-9a-f]{20}\"|ins-1-|CUST-SYN", text), f.name
