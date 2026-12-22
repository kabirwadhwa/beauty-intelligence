"""Meta Ads through Meta's official Ads connector (read only), checked against GA4 and the tills.

An operator (or Claude with the connector) saves each reply of `ads_get_ad_entities` in one folder, next to two GA4
replies and a config.json. `bi meta-snapshot TENANT FOLDER --out FILE` then writes the app's ads.json and fills
ops.media_daily. Only totals are read: no person, no audience list. See docs/MEDIA.md for the queries.

Why three sources. Meta credits itself with every order placed within days of a click. GA4 credits the last click only.
The tills know whether the product sold at all. The truth lies between the first two, and the third settles launches.
"""
from __future__ import annotations

import json
import re
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Callable, Iterable

METRICS = {"spend": "amount_spent", "imp": "impressions", "clk": "link_click", "land": "landing_page_view", "cart": "omni_add_to_cart",
           "buy": "omni_purchase", "val": "omni_purchase_values"}
SECTIONS = ("campaign_daily", "account_daily", "ads", "adsets", "placements", "demographics")


def number(v: Any) -> float:
    """Meta sends 12.3, "12.3", null or {"value": "12.3", "unit": "EUR"}."""
    if isinstance(v, dict):
        v = v.get("value")
    try:
        return float(v) if v not in (None, "") else 0.0
    except (TypeError, ValueError):
        return 0.0


def entities(reply: Any) -> list[dict]:
    """The rows of one ads_get_ad_entities reply. A reply with a next page is refused, because its totals would be short."""
    d = json.loads(reply) if isinstance(reply, (str, bytes)) else reply
    if (d.get("pagination") or {}).get("next_cursor"):
        raise ValueError("this reply has more pages: fetch them all and merge the rows first")
    r = d.get("ad_entities", [])
    return json.loads(r) if isinstance(r, str) else r


def metrics(row: dict) -> dict[str, float]:
    return {k: number(row.get(f)) for k, f in METRICS.items()}


def total(rows: Iterable[dict], key: Callable[[dict], Any] = lambda r: "all") -> dict[Any, dict[str, float]]:
    out: dict[Any, dict[str, float]] = defaultdict(lambda: dict.fromkeys(METRICS, 0.0))
    for r in rows:
        t = out[key(r)]
        for k, v in metrics(r).items():
            t[k] += v
    return dict(out)


def media_rows(rows: Iterable[dict], currency: str = "EUR", file: str = "Meta Ads connector") -> list[dict]:
    """Day by campaign, in the shape of ops.media_daily. Campaigns sharing a name are added together."""
    t = total(rows, lambda r: (r["date_start"], r["name"]))
    return [{"platform": "meta", "day": date.fromisoformat(d), "campaign": c, "currency": currency, "spend": m["spend"], "impressions": m["imp"],
             "clicks": m["clk"], "conversions": m["buy"], "revenue": m["val"], "sessions": None, "file": file} for (d, c), m in sorted(t.items())]


def blind_days(daily: Iterable[dict]) -> list[str]:
    """Days with spend and no purchase recorded by Meta while the website did sell: the tracking was down, not the ads."""
    return [r["d"] for r in daily if r["spend"] > 0 and not r["buy"] and r["site_tx"] > 0]


def _ga(path: Path, fields: list[str]) -> list[dict]:
    d = json.loads(path.read_text(encoding="utf-8"))
    rows = d["data"]["data"] if isinstance(d.get("data"), dict) else d["data"]
    return [dict(zip(fields, r)) for r in rows[1:]]


def _r(d: dict, n: int = 2) -> dict:
    return {k: round(v, n) if isinstance(v, float) else v for k, v in d.items()}


def till_check(con, launch: dict) -> dict:
    """What the tills sold of a launched product during its ads, against what the period before leads us to expect.

    Expected = sales of the same products before the ads x how much ALL till sales grew between the two periods, so that
    a busy season is not credited to the ads. `extra` is what is left. It is an indication, not proof.
    """
    likes = " or ".join(["l.designation ilike ?"] * len(launch["like"]))

    def sold(a: str, b: str) -> tuple[float, float, float]:
        return con.execute(f"""with l as (select l.amount_ttc v, s.channel = 'e-shop' web, l.brand = ? and ({likes}) hit
                from core.transaction_line l left join core.store s using (store_code) where l.txn_date between ? and ?)
            select coalesce(sum(v) filter (where hit and web is not true), 0), coalesce(sum(v) filter (where hit and web), 0), coalesce(sum(v), 0) from l""",
                           [launch["brand"], *launch["like"], a, b]).fetchone()

    def days(a: str, b: str) -> int:
        return (date.fromisoformat(b) - date.fromisoformat(a)).days + 1

    stores, eshop, everything = sold(launch["from"], launch["till_to"])
    b_stores, b_eshop, b_everything = sold(launch["base_from"], launch["base_to"])
    if not everything or not b_everything:
        raise ValueError(f"no till sales loaded around {launch['name']}")
    expected = (b_stores + b_eshop) * everything / b_everything
    return {"stores": round(stores), "eshop": round(eshop), "expected": round(expected), "extra": round(stores + eshop - expected),
            "days": days(launch["from"], launch["till_to"]), "days_ads": days(launch["from"], launch["to"])}


def build_snapshot(folder: str | Path, con=None) -> dict:
    folder = Path(folder)
    cfg = json.loads((folder / "config.json").read_text(encoding="utf-8"))
    S = {k: entities((folder / f"{k}.json").read_text(encoding="utf-8")) for k in SECTIONS}
    d0, d1, c0 = cfg["from"], cfg["to"], cfg.get("compare_from", cfg["from"])
    is_launch = lambda n: re.search(cfg["launch"], n) is not None
    kind = lambda n: "launch" if is_launch(n) else "promo"
    strip = lambda n: n.replace(cfg.get("strip", ""), "")
    cd = [r for r in S["campaign_daily"] if d0 <= r["date_start"] <= d1]

    ga_ads = _ga(folder / "ga4_ads.json", ["d", "c", "ad", "ses", "tx", "rev"])
    ga_site = _ga(folder / "ga4_site.json", ["d", "ch", "ses", "tx", "rev"])

    def ga_sum(rows, key):
        out: dict[Any, list[float]] = defaultdict(lambda: [0.0, 0.0, 0.0])
        for r in rows:
            for i, f in enumerate(("ses", "tx", "rev")):
                out[key(r)][i] += number(r[f])
        return out

    by_day, by_day_kind = total(cd, lambda r: r["date_start"]), total(cd, lambda r: (r["date_start"], kind(r["name"])))
    g_day, s_day = ga_sum(ga_ads, lambda r: r["d"]), ga_sum(ga_site, lambda r: r["d"])
    zero = dict.fromkeys(METRICS, 0.0)
    daily, d = [], date.fromisoformat(d0)
    while d <= date.fromisoformat(d1):
        k = d.isoformat(); m = by_day.get(k, zero); g = g_day.get(k, [0, 0, 0]); s = s_day.get(k, [0, 0, 0])
        daily.append(_r({"d": k, "spend": m["spend"], "launch": by_day_kind.get((k, "launch"), zero)["spend"], "clk": m["clk"], "buy": m["buy"], "val": m["val"], "cart": m["cart"],
                         "ga_ses": g[0], "ga_tx": g[1], "ga_rev": g[2], "site_tx": s[1], "site_rev": s[2]}))
        d += timedelta(days=1)

    months = []
    for mth in sorted({r["d"][:7] for r in daily}):
        x = [r for r in daily if r["d"].startswith(mth)]
        t = {k: sum(r[k] for r in x) for k in ("spend", "launch", "buy", "val", "ga_ses", "ga_tx", "ga_rev", "site_rev")}
        imp = sum(number(r.get("impressions")) for r in cd if r["date_start"].startswith(mth))
        reach = cfg.get("monthly_reach", {}).get(mth)
        months.append(_r({"m": mth, **t, "imp": imp, "reach": reach, "freq": imp / reach if reach else None}))

    # GA4 joins on the campaign name, which the tracking links carry
    g_c, g_ad = ga_sum(ga_ads, lambda r: r["c"]), ga_sum(ga_ads, lambda r: r["ad"])
    camps = []
    for n, m in total(cd, lambda r: r["name"]).items():
        ds = [r["date_start"] for r in cd if r["name"] == n and number(r.get("amount_spent")) > 0]
        g = g_c.get(n, [0, 0, 0]); s = strip(n)
        camps.append(_r({"n": cfg.get("names", {}).get(s, s.replace("_performance", "").replace("ao-katalog-", "Catalogue test, ")), "raw": n, "kind": kind(n), "d0": min(ds, default=None), "d1": max(ds, default=None),
                         **m, "ga_ses": g[0], "ga_tx": g[1], "ga_rev": g[2]}))
    camps.sort(key=lambda r: -r["spend"])

    ads = []
    for n, m in total(S["ads"], lambda r: r["name"]).items():
        if m["spend"] < 500:
            continue
        g = g_ad.get(n, [0, 0, 0]); src = next(r for r in S["ads"] if r["name"] == n)
        fmt = "Video" if "_video_" in n else "Carousel" if "_carousel_" in n else "Image and video" if "image+video" in n else "Image"
        ads.append(_r({"n": n, "fmt": fmt, "kind": kind(src["campaign_name"]), **m, "ga_ses": g[0], "ga_tx": g[1], "ga_rev": g[2]}))
    ads.sort(key=lambda r: -r["spend"])

    place = [_r({"p": k[0], "pos": k[1], "kind": k[2], **m}) for k, m in total(S["placements"], lambda r: (r["publisher_platform"], r["platform_position"], kind(r["name"]))).items() if m["spend"] >= 100]
    demo = [_r({"age": k[0], "sex": k[1], "kind": k[2], **m}) for k, m in total(S["demographics"], lambda r: (r["age"], r["gender"], kind(r["name"]))).items() if m["spend"] >= 100]
    aud = lambda n: "remarketing" if "_rmk_" in n else "visitors" if "website-visitors" in n else "broad" if "_broad_" in n else "interest"
    audiences = [_r({"a": k[0], "kind": k[1], **m}) for k, m in total(S["adsets"], lambda r: (aud(r["name"]), kind(r["campaign_name"]))).items() if m["spend"] >= 100]

    cmp = [r for r in daily if r["d"] >= c0]
    add = lambda rows, *ks: _r({k: sum(r[k] for r in rows) for k in ks})
    dark = blind_days(daily)
    out = {"source": "Meta Ads connector (official, read only)", "account": cfg["account"], "from": d0, "to": d1, "compare_from": c0,
           "total": add(daily, "spend", "launch", "buy", "val", "clk"),
           "compare": add(cmp, "spend", "buy", "val", "ga_ses", "ga_tx", "ga_rev", "site_rev"),
           "blind": {"days": dark, **add([r for r in daily if r["d"] in dark], "spend", "ga_tx", "ga_rev", "site_tx", "site_rev", "cart")},
           "daily": daily, "months": months, "campaigns": camps, "ads": ads, "placements": place, "people": demo, "audiences": audiences,
           "visitors": cfg.get("visitors"), "launches": []}
    for l in cfg.get("launches", []):
        cs = [c for c in camps if l["campaign"] in c["raw"]]
        in_tills = sum(number(r.get("amount_spent")) for r in cd if l["campaign"] in r["name"] and r["date_start"] <= l["till_to"])
        out["launches"].append({"n": l["name"], "what": l["what"], "from": l["from"], "to": l["to"], "till_to": l["till_to"], "spend_in_tills": round(in_tills), **add(cs, "spend", "clk", "val", "ga_ses", "ga_rev"),
                                "till": till_check(con, l) if con is not None else None})
    # the same rows must add up at every level, or a pull was cut short
    for name in ("ads", "adsets", "placements", "demographics"):
        got = sum(number(r.get("amount_spent")) for r in S[name])
        if abs(got - out["total"]["spend"]) > 0.01 * max(out["total"]["spend"], 1):
            raise ValueError(f"{name}.json adds up to {got:,.0f}, the campaigns to {out['total']['spend']:,.0f}: pull it again")
    return out
