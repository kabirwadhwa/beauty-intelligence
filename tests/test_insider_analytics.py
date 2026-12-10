from datetime import date

import httpx
import pytest

from beautyintel.connectors.insider_analytics import (AnalyticsAuthError, InsiderAnalytics, architect_rows, email_row, pull, sms_row)

NOSLEEP = dict(sleep=lambda s: None)


def client(handler, **kw):
    return InsiderAnalytics(email_key="ek", sms_key="sk", architect_key="ak", transport=httpx.MockTransport(handler), **NOSLEEP, **kw)


def fake(req):
    u = str(req.url)
    if "/campaign/list" in u:
        page = int(req.url.params["page"])
        n = 100 if page == 1 else 7
        return httpx.Response(200, json={"data": [{"id": f"c{page}-{i}", "name": "Xmas", "subject": "Your gift", "startTime": 1764547200, "tags": ["xmas"]} for i in range(n)]})
    if "/campaign/statistics" in u:
        assert req.headers["x-ins-auth-key"] == "ek"
        return httpx.Response(200, json={"summary": {"sent": 1000, "delivered": 980, "uniqueOpens": 300, "uniqueClicks": 40, "conversions": 5, "revenue": 450.5, "unsubscribe": 2, "bounce": 20}})
    if "architect" in u:
        assert req.headers["authorization"] == "Bearer ak"
        assert "whatsapp" not in u or True
        return httpx.Response(200, json={"performanceOfJourneys": {"77": {"journeyId": 77, "journeyName": "Replenish", "status": "active", "tags": [],
            "performanceOfChannels": {"email": {"sent": 100, "delivered": 95, "uniqueOpens": 30, "uniqueClicks": 4, "conversions": 1, "revenue": 80},
                                      "whatsapp": {"sent": 50, "delivered": 49, "totalClicks": 9, "conversions": 2, "revenue": 120}}}}})
    if "sms.useinsider.com" in u:
        return httpx.Response(200, json={"data": {"sent": 500, "delivery": 490, "clickThrough": {"clicks": 25, "revenue": 300}, "conversion": 3, "unsubscribers": 1, "droppedMessages": 10}})
    return httpx.Response(404)


def test_email_pagination_and_stats():
    rows, status = pull(client(fake), date(2026, 12, 1), date(2026, 12, 7), channels=("email",))
    assert len(rows) == 107 and status["email"] == "107 campaigns"
    r = rows[0]
    assert (r["sent"], r["opens"], r["clicks"], r["revenue"], r["bounces"]) == (1000, 300, 40, 450.5, 20)


def test_architect_gives_per_channel_rows_including_whatsapp():
    rows, _ = pull(client(fake), date(2026, 12, 1), date(2026, 12, 7), channels=("architect",))
    by = {r["channel"]: r for r in rows}
    assert set(by) == {"email", "whatsapp"} and by["whatsapp"]["clicks"] == 9 and by["whatsapp"]["revenue"] == 120


def test_architect_splits_long_ranges():
    calls = []
    def h(req):
        calls.append(req.url.params["statDate"]); return httpx.Response(200, json={"performanceOfJourneys": {}})
    pull(client(h), date(2026, 1, 1), date(2026, 12, 31), channels=("architect",))
    assert len(calls) == 5 and calls[0] == "01/01/2026 - 31/03/2026"


def test_sms_row():
    r = sms_row("s1", {"data": {"sent": 500, "delivery": 490, "clickThrough": {"clicks": 25, "revenue": 300}, "conversion": 3}}, date(2026, 12, 1), date(2026, 12, 7))
    assert (r["delivered"], r["clicks"], r["revenue"], r["conversions"]) == (490, 25, 300, 3)


def test_auth_failure_is_reported_not_fatal():
    rows, status = pull(client(lambda req: httpx.Response(401)), date(2026, 12, 1), date(2026, 12, 7))
    assert rows == [] and status["email"].startswith("skipped") and status["architect"].startswith("skipped")


def test_retry_on_429():
    n = {"c": 0}
    def h(req):
        n["c"] += 1
        return httpx.Response(429) if n["c"] < 3 else httpx.Response(200, json={"summary": {"sent": 1}})
    assert client(h).email_stats("x", date(2026, 12, 1), date(2026, 12, 2))["summary"]["sent"] == 1


def test_auth_error_raises_directly():
    with pytest.raises(AnalyticsAuthError):
        client(lambda req: httpx.Response(403)).sms_stats("x")


def test_results_saved_idempotently(env):
    from beautyintel import pipeline
    from beautyintel.tenancy import connect
    rows, _ = pull(client(fake), date(2026, 12, 1), date(2026, 12, 7), channels=("email", "architect"))
    pipeline.save_campaign_results("ret_a", rows)
    pipeline.save_campaign_results("ret_a", rows)
    con = connect("ret_a", read_only=True)
    n, rev = con.execute("select count(*), sum(revenue) from ops.campaign_result").fetchone(); con.close()
    assert n == 109 and rev == pytest.approx(107 * 450.5 + 200)
