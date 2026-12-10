import json

import httpx
import pytest

from beautyintel.connectors.insider import (MAX_USERS, InsiderAuthError, InsiderClient, batches, user_payload)


def mock(handler):
    return httpx.MockTransport(handler)


def test_headers_batches_and_skip_hook():
    seen = []
    def h(req):
        b = json.loads(req.content); seen.append((req.headers, b))
        return httpx.Response(200, json={"data": {"success": {"count": len(b["users"])}, "fail": {"count": 0}}})
    c = InsiderClient(partner="MarionnaudFrance", token="tok", transport=mock(h), sleep=lambda s: None)
    users = [{"insider_id": f"id{i}", "attributes": {"custom": {"bi_group": "test"}}} for i in range(2500)]
    r = c.upsert(users)
    assert r.users_sent == 2500 and r.requests == 3
    hd, body = seen[0]
    assert hd["x-partner-name"] == "marionnaudfrance" and hd["x-request-token"] == "tok"
    assert body["skip_hook"] is True and len(body["users"]) == MAX_USERS


def test_partial_failures_are_counted():
    def h(req):
        return httpx.Response(200, json={"data": {"fail": {"count": 2, "errors": [{"reason": "bad id"}]}}})
    r = InsiderClient(partner="p", token="t", transport=mock(h)).upsert([{"insider_id": "a", "attributes": {"custom": {"x": 1}}}] * 10)
    assert r.users_failed == 2 and r.users_sent == 8 and r.errors


def test_retries_on_429_then_succeeds():
    calls = {"n": 0}
    def h(req):
        calls["n"] += 1
        return httpx.Response(429) if calls["n"] < 3 else httpx.Response(200, json={})
    r = InsiderClient(partner="p", token="t", transport=mock(h), sleep=lambda s: None).upsert([{"insider_id": "a", "attributes": {"custom": {"x": 1}}}])
    assert calls["n"] == 3 and r.users_sent == 1


def test_bad_credentials_stop_immediately():
    def h(req):
        return httpx.Response(403)
    with pytest.raises(InsiderAuthError):
        InsiderClient(partner="p", token="t", transport=mock(h)).check()


def test_check_accepts_400_for_empty_body():
    def h(req):
        return httpx.Response(400, json={"message": "users required"})
    assert InsiderClient(partner="p", token="t", transport=mock(h)).check() == "credentials accepted"


def test_dry_run_sends_nothing():
    def h(req):
        raise AssertionError("no request expected")
    r = InsiderClient(partner="p", token="t", transport=mock(h)).upsert([{"insider_id": "a"}] * 5, dry_run=True)
    assert r.users_sent == 5


def test_payload_and_size_limit():
    row = {"crm_user_id": "ins-1", "campaign": "xmas26", "grp": "holdout", "action": "replenish", "reason": "r" * 400,
           "suggested_product": "P", "brand": "B", "store_code": None, "score": 1.234, "as_of": "2026-12-07"}
    u = user_payload(row)
    assert u["insider_id"] == "ins-1" and u["attributes"]["custom"]["bi_group"] == "holdout"
    assert len(u["attributes"]["custom"]["bi_reason"]) == 250 and u["attributes"]["custom"]["bi_store"] == 0
    big = [{"insider_id": str(i), "attributes": {"custom": {"bi_reason": "x" * 9000}}} for i in range(800)]
    assert all(len(json.dumps(b)) < 5_000_000 for b in batches(big))


def test_rows_from_engine(env):
    from beautyintel import pipeline
    rows = pipeline.insider_rows("ret_a")
    assert rows and {r["grp"] for r in rows} <= {"test", "holdout"}
    assert all(r["crm_user_id"] for r in rows)


def test_activation_is_logged(env):
    from beautyintel import pipeline
    from beautyintel.tenancy import connect
    pipeline.log_activation("ret_a", "insider", "xmas26", 10, 1, True)
    con = connect("ret_a", read_only=True)
    assert con.execute("select users_sent, users_failed, dry_run from ops.activation_log").fetchall()[-1] == (10, 1, True)
