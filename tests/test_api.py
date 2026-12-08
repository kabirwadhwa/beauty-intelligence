import pytest


@pytest.fixture(scope="module")
def client(env):
    from fastapi.testclient import TestClient
    from beautyintel.api.app import app
    from beautyintel import control
    keys = {"a_view": control.create_key("ret_a", "viewer"), "a_an": control.create_key("ret_a", "analyst"),
            "b_view": control.create_key("ret_b", "viewer"), "plat": control.create_key("*", "admin"), "a_admin": control.create_key("ret_a", "admin")}
    return TestClient(app), keys


def test_auth_required(client):
    c, k = client
    assert c.get("/v1/overview").status_code == 401
    assert c.get("/v1/overview", headers={"x-api-key": "bi_wrong"}).status_code == 401


def test_tenant_isolation(client):
    c, k = client
    a = c.get("/v1/overview", headers={"x-api-key": k["a_view"]}).json()
    b = c.get("/v1/overview", headers={"x-api-key": k["b_view"]}).json()
    assert a["counts"] != b["counts"]
    # the tenant can't be chosen by the caller
    r = c.get("/v1/overview?tenant=ret_b", headers={"x-api-key": k["a_view"]}).json()
    assert r["counts"] == a["counts"]
    assert c.get("/v1/overview", headers={"x-api-key": k["plat"]}).status_code == 400


def test_roles(client):
    c, k = client
    body = {"name": "VIP comeback", "filters": {"actions": ["christmas_comeback"], "segments": ["VIP"]}}
    assert c.post("/v1/audiences/requests", json=body, headers={"x-api-key": k["a_view"]}).status_code == 403
    r = c.post("/v1/audiences/requests", json=body, headers={"x-api-key": k["a_an"]})
    assert r.status_code == 201 and r.json()["to_contact"] >= 0
    mine = c.get("/v1/audiences/requests", headers={"x-api-key": k["a_view"]}).json()
    theirs = c.get("/v1/audiences/requests", headers={"x-api-key": k["b_view"]}).json()
    assert len(mine) == 1 and theirs == []


def test_audience_count(client):
    c, k = client
    r = c.post("/v1/audiences/count", json={"actions": ["win_back"]}, headers={"x-api-key": k["a_view"]}).json()
    assert set(r) >= {"to_contact", "holdout", "not_reachable", "by_segment"}


def test_kb_write_is_platform_only(client):
    c, k = client
    obs = {"type": "promo", "retailer": "Competitor X", "regular_price": 100, "promo_price": 70, "date": "2026-12-01"}
    assert c.post("/v1/kb", json=obs, headers={"x-api-key": k["a_admin"]}).status_code == 403
    assert c.post("/v1/kb", json=obs, headers={"x-api-key": k["plat"]}).status_code == 201
    rows = c.get("/v1/kb", headers={"x-api-key": k["b_view"]}).json()
    assert rows and rows[0]["discount_pct"] == 30.0
    bad = dict(obs, source_url="javascript:alert(1)")
    assert c.post("/v1/kb", json=bad, headers={"x-api-key": k["plat"]}).status_code == 422
