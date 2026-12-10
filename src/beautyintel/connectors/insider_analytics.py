"""Insider (Insider One) campaign and journey results, read-only.

Separate from the UCD write key on purpose: these keys can only read reports, so a leak cannot change profiles.
Each Insider "Campaign Analytics" key is generated for one channel (Settings > InOne Settings >
Integration Settings > API Keys > Generate API Key > Analytics). Credentials come from the environment,
or are injected by the platform's egress proxy (then leave the variable unset):

  INSIDER_ANALYTICS_EMAIL_KEY      email v2 list + statistics     header X-INS-AUTH-KEY   100 req/min
  INSIDER_ANALYTICS_SMS_KEY        SMS campaign analytics         header X-INS-AUTH-KEY
  INSIDER_ANALYTICS_ARCHITECT_KEY  Architect journeys, all channels (email, SMS, WhatsApp, push...)
                                   header Authorization: Bearer   200 req/min

Architect is the only Insider analytics API that reports WhatsApp, so WhatsApp results come through journeys.
"""
from __future__ import annotations
import json
import os
import time
from datetime import date, datetime, timedelta, timezone

import httpx

EMAIL_BASE = "https://analytics.api.useinsider.com/email/v2"
SMS_URL = "https://sms.useinsider.com/analytics/v1/campaign"
ARCHITECT_URL = "https://architect-analytics.api.useinsider.com/v1/overall"
ARCHITECT_CHANNELS = ("web-push", "app-push", "email", "sms", "whatsapp", "in-app", "journey-web", "call-api")
METRICS = ("sent", "delivered", "opens", "clicks", "conversions", "revenue", "unsubscribes", "bounces")


class AnalyticsError(RuntimeError):
    pass


class AnalyticsAuthError(AnalyticsError):
    pass


def _num(d, *keys):
    """First numeric value found under any of keys; nested {count|total|value: n} accepted."""
    for k in keys:
        v = d.get(k) if isinstance(d, dict) else None
        if isinstance(v, dict):
            for kk in ("count", "total", "value", "unique"):
                if isinstance(v.get(kk), (int, float)):
                    return v[kk]
        elif isinstance(v, (int, float)) and not isinstance(v, bool):
            return v
        elif isinstance(v, str):
            try:
                return float(v)
            except ValueError:
                pass
    return None


def _epoch(d: date, end=False) -> int:
    t = datetime(d.year, d.month, d.day, tzinfo=timezone.utc)
    return int((t + timedelta(days=1, seconds=-1) if end else t).timestamp())


class _Channel:
    def __init__(self, key, header, per_min, transport, sleep, max_retries):
        self.http = httpx.Client(timeout=60, transport=transport, headers={"Accept": "application/json", **({header[0]: header[1] % key} if key else {})})
        self.gap, self.sleep, self.max_retries, self.last = 60.0 / per_min, sleep, max_retries, 0.0

    def call(self, method, url, **kw):
        for attempt in range(self.max_retries + 1):
            wait = self.gap - (time.monotonic() - self.last)
            if wait > 0:
                self.sleep(wait)
            self.last = time.monotonic()
            try:
                r = self.http.request(method, url, **kw)
            except httpx.TransportError as e:
                if attempt == self.max_retries:
                    raise AnalyticsError(f"network error: {e}") from e
                self.sleep(2 ** attempt); continue
            if r.status_code in (401, 403):
                raise AnalyticsAuthError(f"{url}: {r.status_code}, key missing, wrong channel or IP not allow-listed")
            if r.status_code == 429 or r.status_code >= 500:
                if attempt == self.max_retries:
                    raise AnalyticsError(f"{url}: {r.status_code} after {attempt + 1} tries")
                self.sleep(min(60, 2 ** attempt * (5 if r.status_code == 429 else 1))); continue
            if r.status_code >= 400:
                raise AnalyticsError(f"{url}: {r.status_code} {r.text[:300]}")
            return r.json()


class InsiderAnalytics:
    def __init__(self, email_key=None, sms_key=None, architect_key=None, transport=None, sleep=time.sleep, max_retries=5):
        env = os.environ.get
        mk = lambda k, h, pm: _Channel((k or "").strip(), h, pm, transport, sleep, max_retries)
        self.email = mk(email_key if email_key is not None else env("INSIDER_ANALYTICS_EMAIL_KEY"), ("X-INS-AUTH-KEY", "%s"), 90)
        self.sms = mk(sms_key if sms_key is not None else env("INSIDER_ANALYTICS_SMS_KEY"), ("X-INS-AUTH-KEY", "%s"), 90)
        self.arch = mk(architect_key if architect_key is not None else env("INSIDER_ANALYTICS_ARCHITECT_KEY"), ("Authorization", "Bearer %s"), 180)

    # ---- email (v2) -------------------------------------------------------------------------
    def email_campaigns(self, max_pages=500):
        out = []
        for page in range(1, max_pages + 1):
            data = (self.email.call("GET", f"{EMAIL_BASE}/campaign/list", params={"page": page, "perPage": 100}) or {}).get("data") or []
            out += data
            if len(data) < 100:
                break
        return out

    def email_stats(self, campaign_id, d_from: date, d_to: date):
        return self.email.call("GET", f"{EMAIL_BASE}/campaign/statistics",
                               params={"campaignId": campaign_id, "startTime": _epoch(d_from), "endTime": _epoch(d_to, True)})

    # ---- SMS ----------------------------------------------------------------------------------
    def sms_stats(self, campaign_id):
        return self.sms.call("POST", SMS_URL, json={"campaignId": campaign_id})

    # ---- Architect journeys (all channels, WhatsApp included) -----------------------------------
    def architect_overall(self, d_from: date, d_to: date, channels=None, conversion_goal=0):
        params = [("statDate", f"{d_from:%d/%m/%Y} - {d_to:%d/%m/%Y}"), ("conversionGoal", conversion_goal), ("removeNoDataJourneys", 1)]
        params += [("statuses[]", s) for s in ("active", "passive", "sunset")]
        params += [("channels[]", c) for c in (channels or [])]
        return self.arch.call("GET", ARCHITECT_URL, params=params)

    # ---- check ----------------------------------------------------------------------------------
    def check(self):
        out = {}
        for name, fn in (("email", lambda: self.email.call("GET", f"{EMAIL_BASE}/campaign/list", params={"page": 1, "perPage": 1})),
                         ("architect", lambda: self.architect_overall(date.today() - timedelta(days=1), date.today()))):
            try:
                fn(); out[name] = "ok"
            except AnalyticsAuthError as e:
                out[name] = f"auth failed: {e}"
            except AnalyticsError as e:
                out[name] = f"error: {e}"
        out["sms"] = "not checked (needs a campaign id: bi insider-analytics --sms-ids)"
        return out


# ---- normalise to one row shape -------------------------------------------------------------------
def email_row(camp: dict, stats: dict, d_from: date, d_to: date) -> dict:
    s = (stats or {}).get("summary") or (stats or {}).get("data", {}).get("summary") or {}
    return {"source": "insider_email", "channel": "email", "campaign_id": str(camp.get("id")), "name": camp.get("name"),
            "subject": camp.get("subject"), "tags": json.dumps(camp.get("tags") or []), "started": str(camp.get("startTime") or ""),
            "period_from": d_from, "period_to": d_to,
            "sent": _num(s, "sent"), "delivered": _num(s, "delivered"), "opens": _num(s, "uniqueOpens", "opens"),
            "clicks": _num(s, "uniqueClicks", "clicks"), "conversions": _num(s, "conversions", "conversion"),
            "revenue": _num(s, "revenue"), "unsubscribes": _num(s, "unsubscribe", "unsubscribes"), "bounces": _num(s, "bounce", "bounces"),
            "raw": json.dumps(s)}


def sms_row(campaign_id, stats: dict, d_from: date, d_to: date) -> dict:
    s = (stats or {}).get("data") or stats or {}
    ct = s.get("clickThrough") if isinstance(s.get("clickThrough"), dict) else {}
    return {"source": "insider_sms", "channel": "sms", "campaign_id": str(campaign_id), "name": s.get("campaignName") or s.get("name"),
            "subject": None, "tags": "[]", "started": "", "period_from": d_from, "period_to": d_to,
            "sent": _num(s, "sent"), "delivered": _num(s, "delivery", "delivered"), "opens": None,
            "clicks": _num(ct, "clicks"), "conversions": _num(s, "conversion", "conversions"),
            "revenue": _num(ct, "revenue") if ct else _num(s, "revenue"), "unsubscribes": _num(s, "unsubscribers", "unsubscribes"),
            "bounces": _num(s, "droppedMessages"), "raw": json.dumps(s)}


def architect_rows(resp: dict, d_from: date, d_to: date) -> list[dict]:
    rows = []
    for jid, j in ((resp or {}).get("performanceOfJourneys") or {}).items():
        chans = j.get("performanceOfChannels") or {"all": j}
        for ch, m in chans.items():
            rows.append({"source": "insider_architect", "channel": ch, "campaign_id": str(j.get("journeyId") or jid), "name": j.get("journeyName"),
                         "subject": None, "tags": json.dumps(j.get("tags") or []), "started": j.get("status") or "",
                         "period_from": d_from, "period_to": d_to,
                         "sent": _num(m, "sent"), "delivered": _num(m, "delivered"), "opens": _num(m, "uniqueOpens", "totalOpens"),
                         "clicks": _num(m, "uniqueClicks", "totalClicks"), "conversions": _num(m, "conversions", "totalConversions"),
                         "revenue": _num(m, "revenue"), "unsubscribes": _num(m, "unsubscribes"), "bounces": _num(m, "drops"),
                         "raw": json.dumps(m)})
    return rows


def pull(client: InsiderAnalytics, d_from: date, d_to: date, channels=("email", "architect"), sms_ids=(), log=print) -> tuple[list[dict], dict]:
    rows, status = [], {}
    if "email" in channels:
        try:
            camps = client.email_campaigns()
            # statistics only for campaigns that started before the period ends
            n = 0
            for c in camps:
                st = c.get("startTime")
                if isinstance(st, (int, float)) and st > _epoch(d_to, True):
                    continue
                rows.append(email_row(c, client.email_stats(c.get("id"), d_from, d_to), d_from, d_to)); n += 1
            status["email"] = f"{n} campaigns"
        except AnalyticsError as e:
            status["email"] = f"skipped: {e}"
    if "sms" in channels:
        try:
            for cid in sms_ids:
                rows.append(sms_row(cid, client.sms_stats(cid), d_from, d_to))
            status["sms"] = f"{len(sms_ids)} campaigns"
        except AnalyticsError as e:
            status["sms"] = f"skipped: {e}"
    if "architect" in channels:
        try:
            # Insider warns ranges over a year may time out: split into <= 90 day windows
            got, a = 0, d_from
            while a <= d_to:
                b = min(d_to, a + timedelta(days=89))
                r = architect_rows(client.architect_overall(a, b), a, b); rows += r; got += len(r); a = b + timedelta(days=1)
            status["architect"] = f"{got} journey x channel rows"
        except AnalyticsError as e:
            status["architect"] = f"skipped: {e}"
    return rows, status
