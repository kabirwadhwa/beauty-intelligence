"""Google Analytics 4 through Supermetrics (no Google Cloud project, no service account).

The retailer connects GA4 once in Supermetrics. Then two routes fill the same snapshot:
  * live, in the app: the Website page calls the viewer's Supermetrics connector (data_query, get_async_query_results)
    for daily totals and channels, this season against the same weekdays last year;
  * batch: an operator (or Claude with the Supermetrics MCP) runs the queries in QUERIES and saves each reply as
    <section>.json or .txt in one folder; `bi ga4-snapshot` / tools/make_web_data.py turns them into web/data/web.json.

The snapshot holds daily traffic and revenue TY vs LY, channel mix, device x visitor, cities, monthly totals,
brand demand (product views, units, revenue; brand spellings merged) and CRM campaigns with GA4 last-click revenue
next to Insider's own attribution (joined on campaign name from ops.campaign_result / media.json).
"""
from __future__ import annotations

import json
import re
import unicodedata
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Iterable

DS_ID = "GAWA"
# The retailer's own GA4 channel grouping. Marionnaud's is "MFR Gpe Canaux - Macro"; set per tenant.
DEFAULT_CHANNEL_FIELD = "sessionDefaultChannelGrouping"

# section -> (fields, period). period: ty, ly (same weekday last year, 364 days back), ty_ly (one query with
# compare_type=prev_year_weekday, compare_show=value), months (Jan of last year to as_of).
QUERIES: dict[str, tuple[str, str]] = {
    "monthly": ("yearMonth,sessions,totalUsers,engagedSessions,addToCarts,checkouts,transactions,purchaseRevenue", "months"),
    "daily": ("date,sessions,addToCarts,transactions,purchaseRevenue", "ty_ly"),
    "channels": ("{channel},sessions,addToCarts,checkouts,transactions,purchaseRevenue", "ty_ly"),
    "device": ("deviceCategory,newVsReturning,sessions,addToCarts,checkouts,transactions,purchaseRevenue", "ty"),
    "cities": ("city,sessions,transactions,purchaseRevenue", "ty"),
    "brands_ty": ("itemBrand,itemsViewed,itemPurchaseQuantity,itemRevenue", "ty"),
    "brands_ly": ("itemBrand,itemsViewed,itemPurchaseQuantity,itemRevenue", "ly"),
    "campaigns": ("sessionCampaignName,sessions,transactions,purchaseRevenue", "ty"),  # filter: sessionSource == <CRM source>
}


def query_plan(start: date, end: date, channel_field: str = DEFAULT_CHANNEL_FIELD, crm_source: str | None = None) -> list[dict]:
    """The data_query arguments for each section (account ids are added by the caller)."""
    ly0, ly1 = start - timedelta(days=364), end - timedelta(days=364)
    out = []
    for sec, (fields, period) in QUERIES.items():
        q: dict[str, Any] = {"section": sec, "ds_id": DS_ID, "fields": fields.format(channel=channel_field),
                             "date_range_type": "custom", "settings": {"ROUND_METRICS_TO": 0}, "compress": True}
        if period == "months":
            q.update(start_date=f"{end.year - 1}-01-01", end_date=end.isoformat())
        elif period == "ly":
            q.update(start_date=ly0.isoformat(), end_date=ly1.isoformat())
        else:
            q.update(start_date=start.isoformat(), end_date=end.isoformat())
        if period == "ty_ly":
            q.update(compare_type="prev_year_weekday", compare_show="value")
        if sec == "campaigns" and crm_source:
            q["filters"] = f"sessionSource == {crm_source}"
        out.append(q)
    return out


def _split(line: str) -> list[str]:
    out, cur, q = [], "", False
    for ch in line:
        if ch == '"':
            q = not q
        elif ch == "," and not q:
            out.append(cur); cur = ""
        else:
            cur += ch
    out.append(cur)
    return out


def _cell(v: Any) -> Any:
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip()
    if s in ("", "null", "None"):
        return None
    try:
        return float(s)
    except ValueError:
        return s


def parse_reply(reply: Any) -> list[list]:
    """Rows (header first) from a Supermetrics data_query / get_async_query_results reply.

    Accepts the whole reply dict, its JSON text, or the compact text table:
      "[N]{a,b,c}:\\n  1,2,3"            (plain query)
      "[N]:\\n  - [3]: A,B,C\\n  - [3]: 1,2,3"  (query with a comparison; header row first)
    or a JSON list of rows."""
    if isinstance(reply, (bytes, str)):
        s = reply.decode() if isinstance(reply, bytes) else reply
        try:
            reply = json.loads(s)
        except ValueError:
            reply = s
    while isinstance(reply, dict):
        if "data" not in reply:
            raise ValueError("reply has no data")
        reply = reply["data"]
    if isinstance(reply, list):
        return [list(r) for r in reply]
    lines = [l for l in str(reply).split("\n") if l.strip()]
    m = re.match(r"\s*\[\d+\]\{(.+)\}:\s*$", lines[0])
    if m:
        return [_split(m.group(1))] + [_split(l.strip()) for l in lines[1:]]
    rows = []
    for l in lines[1:]:
        mm = re.match(r"\s*-\s*\[\d+\]:\s?(.*)$", l)
        if mm:
            rows.append(_split(mm.group(1)))
    if not rows:
        raise ValueError("unrecognised Supermetrics reply")
    return rows


def records(reply: Any, names: Iterable[str]) -> list[list]:
    """Data rows (header dropped) with numbers parsed, re-labelled to `names` by position."""
    rows = parse_reply(reply)[1:]
    names = list(names)
    return [[_cell(v) if i else (str(v).strip() if v is not None else "") for i, v in enumerate(r[: len(names)])] for r in rows]


def norm_brand(b: str) -> str:
    b = unicodedata.normalize("NFKD", b).encode("ascii", "ignore").decode().upper().strip()
    return re.sub(r"\s+", " ", b)


_CH = re.compile(r"_(EML|SMS|PSH|WAP|WA)_")


def campaign_channel(name: str) -> str:
    m = _CH.search(name or "")
    return {"EML": "email", "SMS": "sms", "PSH": "push", "WAP": "whatsapp", "WA": "whatsapp"}.get(m.group(1), "trigger") if m else "trigger"


def stale_campaign(name: str, start: date) -> bool:
    """Campaign codes starting YYMM_ (e.g. 2609_W37_...) sent two or more months before the window: an old link reused."""
    m = re.match(r"(\d{2})(\d{2})_W", name or "")
    if not m:
        return False
    y, mo = 2000 + int(m.group(1)), int(m.group(2))
    return (start.year * 12 + start.month) - (y * 12 + mo) >= 2


def _n(v):
    return v if isinstance(v, float) else None


def build_snapshot(replies: dict[str, Any], *, property_id: str, property_name: str, start: date, end: date,
                   insider: Iterable[dict] = ()) -> dict:
    """web.json for the app from one reply per section (see QUERIES). `insider`: campaign rows with name, ch, d, rev, conv, sent."""
    W: dict[str, Any] = {"source": "Google Analytics 4 via Supermetrics", "property": property_id, "property_name": property_name,
                         "as_of": end.isoformat(),
                         "window": {"ty": [start.isoformat(), end.isoformat()],
                                    "ly": [(start - timedelta(days=364)).isoformat(), (end - timedelta(days=364)).isoformat()],
                                    "ly_rule": "same weekday last year"}}
    if "monthly" in replies:
        W["monthly"] = [dict(m=r[0].replace("|", "-"), s=_n(r[1]), u=_n(r[2]), es=_n(r[3]), atc=_n(r[4]), co=_n(r[5]), tx=_n(r[6]), rev=_n(r[7]))
                        for r in records(replies["monthly"], range(8))]
    if "daily" in replies:
        W["daily"] = sorted([dict(d=r[0], s=_n(r[1]), s_ly=_n(r[2]), atc=_n(r[3]), atc_ly=_n(r[4]), tx=_n(r[5]), tx_ly=_n(r[6]), rev=_n(r[7]), rev_ly=_n(r[8]))
                             for r in records(replies["daily"], range(9))], key=lambda x: x["d"])
    if "channels" in replies:
        W["channels"] = [dict(ch=r[0].strip(), s=_n(r[1]), s_ly=_n(r[2]), atc=_n(r[3]), atc_ly=_n(r[4]), co=_n(r[5]), co_ly=_n(r[6]),
                              tx=_n(r[7]), tx_ly=_n(r[8]), rev=_n(r[9]), rev_ly=_n(r[10]))
                         for r in records(replies["channels"], range(11)) if r[0] not in ("(other)",) and (_n(r[1]) or 0) >= 100]
    if "device" in replies:
        W["devices"] = [dict(dev=r[0], vis=r[1], s=_n(r[2]), atc=_n(r[3]), co=_n(r[4]), tx=_n(r[5]), rev=_n(r[6]))
                        for r in records(replies["device"], range(7)) if r[1] in ("new", "returning")]
    if "cities" in replies:
        W["cities"] = [dict(city=r[0], s=_n(r[1]), tx=_n(r[2]), rev=_n(r[3]))
                       for r in records(replies["cities"], range(4)) if r[0] and r[0] not in ("(not set)", "(other)")]
    if "brands_ty" in replies:
        def agg(rep):
            a: dict[str, list[float]] = {}
            for b, v, u, rv in records(rep, range(4)):
                if not b or b == "(not set)":
                    continue
                x = a.setdefault(norm_brand(b), [0.0, 0.0, 0.0])
                x[0] += v or 0; x[1] += u or 0; x[2] += rv or 0
            return a
        ty, ly = agg(replies["brands_ty"]), agg(replies.get("brands_ly", "[0]{a}:"))
        W["brands"] = sorted([dict(b=k, v=x[0], u=x[1], rev=x[2], v_ly=ly[k][0] if k in ly else None,
                                   u_ly=ly[k][1] if k in ly else None, rev_ly=ly[k][2] if k in ly else None) for k, x in ty.items()],
                             key=lambda r: -r["v"])
    if "campaigns" in replies:
        ins: dict[str, dict] = {}
        for c in insider:
            if c.get("name"):
                x = ins.setdefault(c["name"], {"rev": 0.0, "conv": 0.0, "sent": 0.0, "d": c.get("d")})
                x["rev"] += c.get("rev") or 0; x["conv"] += c.get("conv") or 0; x["sent"] += c.get("sent") or 0
        W["campaigns"] = []
        for name, s, t, r in records(replies["campaigns"], range(4)):
            if not name or name.lower().startswith("insidertest"):
                continue
            i = ins.get(name)
            W["campaigns"].append(dict(name=name, s=s, tx=t, rev=r, ins_rev=i and i["rev"], ins_conv=i and i["conv"], sent=i and i["sent"],
                                       ins_d=i and i["d"], ch=campaign_channel(name), stale=stale_campaign(name, start)))
    return W


def load_folder(folder: Path) -> dict[str, Any]:
    """Saved replies, one file per section: daily.json, channels.txt, ..."""
    out = {}
    for p in sorted(Path(folder).iterdir()):
        if p.stem in QUERIES and p.suffix in (".json", ".txt"):
            out[p.stem] = p.read_text(encoding="utf-8")
    return out
