"""Media without paid connectors: load Meta Ads, Google Ads and GA4 exports (CSV or Excel, English or French).

One row shape for every platform, saved to ops.media_daily (date x platform x campaign):
  spend, impressions, clicks, conversions, revenue, sessions
Platform is detected from the headers (or forced with platform=). Title rows above the table, GA4's '#' comment
lines, totals rows and files without an extension are handled. Later the free native APIs (Meta Marketing API,
Google Ads API, GA4 Data API / BigQuery export) can fill the same table.
"""
from __future__ import annotations
import csv
import io
import re
from datetime import date, datetime, timedelta
from pathlib import Path

from .insider_files import _key, _num

COLS = {
    "day": ["day", "date", "jour", "reportingstarts", "debutdurapport", "dateofreport"],
    "campaign": ["campaignname", "campaign", "nomdelacampagne", "campagne", "sessioncampaign", "sessioncampaignname", "campagnedelasession",
                 "firstusercampaign", "sessionsourcemedium", "sourcesupportdelasession", "sessiondefaultchannelgroup", "groupedecanauxpardefautdelasession"],
    "spend": ["amountspenteur", "amountspent", "montantdepenseeur", "montantdepense", "cost", "cout", "spend", "advertisercost", "coutdelannonceur"],
    "impressions": ["impressions", "impr"],
    "clicks": ["linkclicks", "clicsurunlien", "clicssurunlien", "clicks", "clics", "clicksall", "clicstous"],
    "conversions": ["purchases", "websitepurchases", "achats", "achatssurlesiteweb", "conversions", "conv", "keyevents", "evenementscles", "transactions", "ecommercepurchases", "achatsdecommerceelectronique", "results", "resultats"],
    "revenue": ["purchasesconversionvalue", "websitepurchasesconversionvalue", "valeurdeconversiondesachats", "valeurdeconversiondesachatssurlesiteweb",
                "convvalue", "valeurdeconv", "conversionvalue", "totalrevenue", "revenutotal", "purchaserevenue", "revenusgeneresparlesachats", "revenudesachats"],
    "sessions": ["sessions"],
    "currency": ["currency", "currencycode", "codedevise", "devise"],
}
_LOOK = {}
for f, names in COLS.items():
    for i, n in enumerate(names):
        _LOOK.setdefault(_key(n), (f, i))
MEASURES = ("spend", "impressions", "clicks", "conversions", "revenue", "sessions")


def _table(path: Path) -> list[list]:
    with path.open("rb") as fh:
        magic = fh.read(8)
    if path.suffix.lower() in (".xlsx", ".xls", ".xlsm") or magic.startswith(b"PK") or magic.startswith(b"\xd0\xcf\x11\xe0"):
        from python_calamine import CalamineWorkbook
        wb = CalamineWorkbook.from_path(str(path))
        for n in wb.sheet_names:
            rows = wb.get_sheet_by_name(n).to_python()
            if _hdr(rows) is not None:
                return rows
        return []
    raw = path.read_bytes()
    text = raw.decode("utf-16") if raw[:2] in (b"\xff\xfe", b"\xfe\xff") else raw.decode("utf-8-sig", errors="replace")
    lines = [l for l in text.splitlines() if not l.startswith("#")]
    body = "\n".join(lines)
    dialect = csv.Sniffer().sniff(body[:5000], delimiters=",;\t") if body.strip() else csv.excel
    return list(csv.reader(io.StringIO(body), dialect))


def _hdr(rows):
    for i, r in enumerate(rows[:40]):
        found = {_LOOK[_key(c)][0] for c in r if _key(c) in _LOOK}
        if len(found & set(MEASURES)) >= 2:
            return i
    return None


def _date(v):
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    if isinstance(v, (int, float)) and 30000 < v < 80000:          # Excel serial
        return date(1899, 12, 30) + timedelta(days=int(v))
    s = str(v or "").strip()
    for fmt in ("%Y-%m-%d", "%Y%m%d", "%d/%m/%Y", "%d.%m.%Y", "%Y/%m/%d", "%b %d, %Y", "%d %b %Y"):
        try:
            return datetime.strptime(s[:len(datetime(2026, 12, 31).strftime(fmt))] if fmt != "%b %d, %Y" else s, fmt).date()
        except ValueError:
            continue
    return None


def detect(headers) -> str:
    k = {_key(h) for h in headers}
    if k & {"amountspenteur", "amountspent", "montantdepenseeur", "montantdepense", "reportingstarts", "debutdurapport", "linkclicks", "clicssurunlien"}:
        return "meta"
    if k & {"sessions", "keyevents", "evenementscles", "sessioncampaign", "sessionsourcemedium", "totalrevenue", "revenutotal"}:
        return "ga4"
    if k & {"cost", "cout", "impr", "convvalue", "valeurdeconv", "currencycode"}:
        return "google_ads"
    return "unknown"


def read_media(path, platform: str | None = None) -> list[dict]:
    path = Path(path)
    rows = _table(path)
    h = _hdr(rows)
    if h is None:
        raise ValueError(f"{path.name}: no table with spend/impressions/clicks/sessions columns found")
    head = rows[h]
    col = {}
    for j, c in enumerate(head):
        k = _key(c)
        if k in _LOOK:
            f, rank = _LOOK[k]
            if f not in col or rank < col[f][1]:
                col[f] = (j, rank)
    col = {f: j for f, (j, _) in col.items()}
    plat = platform or detect(head)
    out = []
    for r in rows[h + 1:]:
        g = lambda f: r[col[f]] if f in col and col[f] < len(r) else None
        d = _date(g("day")) if "day" in col else None
        camp = str(g("campaign") or "").strip()
        if _key(camp).startswith("total") or (_key(str(r[0] if r else "")).startswith("total")):
            continue
        vals = {m: _num(g(m)) for m in MEASURES}
        if all(v is None for v in vals.values()) or ("day" in col and d is None):
            continue
        out.append({"platform": plat, "day": d, "campaign": camp or "(all)", "currency": str(g("currency") or "") or None, **vals, "file": path.name})
    return out
