"""Insider (Insider One) connector: write the engine's decisions onto Insider user profiles.

Uses the Unified Customer Database "Upsert User Data" API:
  POST https://unification.useinsider.com/api/user/v1/upsert
  headers X-PARTNER-NAME (lower case) and X-REQUEST-TOKEN (a UCD API key from
  Settings > InOne Settings > Integration Settings > API Keys). Max 1,000 users and 5 MB per request.

What it writes, per customer, as custom attributes (one set per campaign, overwritten on the next run):
  bi_campaign, bi_group (test | holdout), bi_action, bi_reason, bi_product, bi_brand, bi_store, bi_priority, bi_as_of
Holdout customers get bi_group = holdout so the Insider segment can exclude them: no separate file to remember.
It never sends events, never changes consent and sets skip_hook so nothing triggers a journey by itself.

Credentials come from the environment, never from code or files in the repo:
  INSIDER_PARTNER_NAME   e.g. "marionnaudfrance"
  INSIDER_API_TOKEN      the UCD key. Leave unset when the platform's egress proxy injects X-REQUEST-TOKEN.
"""
from __future__ import annotations
import json
import os
import random
import time
from dataclasses import dataclass, field

import httpx

UPSERT_URL = "https://unification.useinsider.com/api/user/v1/upsert"
MAX_USERS = 1000
MAX_BYTES = 4_500_000          # stay under Insider's 5 MB limit
ATTRS = ("bi_campaign", "bi_group", "bi_action", "bi_reason", "bi_product", "bi_brand", "bi_store", "bi_priority", "bi_as_of")


class InsiderError(RuntimeError):
    pass


class InsiderAuthError(InsiderError):
    pass


@dataclass
class PushResult:
    users_sent: int = 0
    users_failed: int = 0
    requests: int = 0
    errors: list = field(default_factory=list)


class InsiderClient:
    def __init__(self, partner: str | None = None, token: str | None = None, url: str = UPSERT_URL,
                 transport: httpx.BaseTransport | None = None, max_retries: int = 5, sleep=time.sleep):
        self.partner = (partner or os.environ.get("INSIDER_PARTNER_NAME") or "").strip().lower()
        if not self.partner:
            raise InsiderError("INSIDER_PARTNER_NAME is not set")
        token = token if token is not None else os.environ.get("INSIDER_API_TOKEN")
        headers = {"X-PARTNER-NAME": self.partner, "Content-Type": "application/json"}
        if token:
            headers["X-REQUEST-TOKEN"] = token.strip()
        self.url, self.max_retries, self.sleep = url, max_retries, sleep
        self.http = httpx.Client(headers=headers, timeout=60, transport=transport)

    def _post(self, body: dict) -> dict:
        data = json.dumps(body, separators=(",", ":"), default=str)
        for attempt in range(self.max_retries + 1):
            try:
                r = self.http.post(self.url, content=data)
            except httpx.TransportError as e:
                if attempt == self.max_retries:
                    raise InsiderError(f"network error: {e}") from e
                self.sleep(min(60, 2 ** attempt + random.random())); continue
            if r.status_code == 403:
                raise InsiderAuthError("Insider refused the credentials (403): check the partner name, the UCD API key and its IP allow-list")
            if r.status_code in (429, 500, 502, 503, 504) and attempt < self.max_retries:
                self.sleep(min(60, 2 ** attempt + random.random())); continue
            if r.status_code >= 400:
                raise InsiderError(f"Insider returned {r.status_code}: {r.text[:300]}")
            try:
                return r.json()
            except ValueError:
                return {}
        raise InsiderError("gave up after retries")

    def check(self) -> str:
        """Checks the credentials without changing any profile: an empty upsert is rejected as 400 when
        the key is valid and as 403 when it is not."""
        try:
            self._post({"users": []})
        except InsiderAuthError:
            raise
        except InsiderError as e:
            if "400" in str(e):
                return "credentials accepted"
            raise
        return "credentials accepted"

    def upsert(self, users: list[dict], dry_run: bool = False) -> PushResult:
        res = PushResult()
        for batch in batches(users):
            res.requests += 1
            if dry_run:
                res.users_sent += len(batch); continue
            out = self._post({"users": batch, "skip_hook": True})
            fail = ((out or {}).get("data") or {}).get("fail") or {}
            nfail = int(fail.get("count") or 0)
            res.users_sent += len(batch) - nfail; res.users_failed += nfail
            if fail.get("errors"):
                res.errors.extend(fail["errors"][: max(0, 20 - len(res.errors))])
        return res


def batches(users: list[dict]):
    cur, size = [], 20
    for u in users:
        n = len(json.dumps(u, separators=(",", ":"), default=str)) + 1
        if cur and (len(cur) >= MAX_USERS or size + n > MAX_BYTES):
            yield cur; cur, size = [], 20
        cur.append(u); size += n
    if cur:
        yield cur


def user_payload(r: dict) -> dict:
    """One recommendation row -> one Insider user. Identifier: the Insider id from the customer file."""
    custom = {"bi_campaign": r["campaign"], "bi_group": r["grp"], "bi_action": r["action"], "bi_reason": (r.get("reason") or "")[:250],
              "bi_product": (r.get("suggested_product") or "")[:250], "bi_brand": r.get("brand") or "",
              "bi_store": int(r["store_code"]) if r.get("store_code") is not None else 0,
              "bi_priority": round(float(r.get("score") or 0), 2), "bi_as_of": str(r["as_of"])}
    return {"insider_id": r["crm_user_id"], "attributes": {"custom": custom}}
