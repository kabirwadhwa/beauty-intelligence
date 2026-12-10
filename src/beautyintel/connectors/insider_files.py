"""Insider without API keys: files both ways.

Out: `segment_files` writes one CSV per action (test group only, holdout left out) with the bi_* attributes,
     ready for Insider's static segment / CSV upload.
In:  `read_report` reads an analytics export from the Insider panel (Excel or CSV: email Campaign Analytics,
     Overall Analytics, Architect journey analytics, SMS/WhatsApp campaign lists) into the same rows the API pull
     produces, so results land in ops.campaign_result whichever way they arrive.
Headers are matched loosely (case, spaces, accents, English or French), and the header row is found
automatically even when the report has a title block above the table.
"""
from __future__ import annotations
import csv
import json
import re
import unicodedata
from datetime import date
from pathlib import Path

ALIASES = {
    "campaign_id": ["campaignid", "id", "journeyid", "idcampagne", "variantid"],
    "name": ["campaignname", "campaign", "name", "journeyname", "journey", "nomdelacampagne", "campagne", "nom", "title"],
    "channel": ["channel", "canal"],
    "subject": ["subject", "subjectline", "objet"],
    "started": ["senddate", "sentdate", "startdate", "date", "launchdate", "datedenvoi", "status"],
    "sent": ["sent", "totalsent", "envoyes", "envoyés", "sentcount"],
    "delivered": ["delivered", "delivery", "delivres", "délivrés", "deliveredcount"],
    "opens": ["uniqueopens", "uniqueopen", "opens", "totalopens", "ouverturesuniques", "ouvertures"],
    "clicks": ["uniqueclicks", "clicks", "totalclicks", "clics", "clicsuniques"],
    "conversions": ["conversions", "conversion", "totalconversions"],
    "revenue": ["revenue", "revenus", "ca", "chiffredaffaires", "totalrevenue"],
    "unsubscribes": ["unsubscribers", "unsubscribes", "unsubscribe", "desabonnements", "désabonnements"],
    "bounces": ["bounces", "bounce", "hardbounces", "rebonds", "drops", "droppedmessages"],
}
METRICS = ("sent", "delivered", "opens", "clicks", "conversions", "revenue", "unsubscribes", "bounces")


def _key(s) -> str:
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]", "", s)


_LOOKUP = {}
for field, names in ALIASES.items():
    for i, n in enumerate(names):
        _LOOKUP.setdefault(_key(n), (field, i))


def _num(v):
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return float(v)
    s = re.sub(r"[^\d,.\-]", "", str(v))
    if not s or s in "-.,":
        return None
    if "," in s and "." in s:                      # 1.234,56 or 1,234.56
        s = s.replace(".", "").replace(",", ".") if s.rfind(",") > s.rfind(".") else s.replace(",", "")
    elif "," in s:
        s = s.replace(",", ".") if len(s.split(",")[-1]) != 3 else s.replace(",", "")
    try:
        return float(s)
    except ValueError:
        return None


def _rows(path: Path) -> list[list]:
    with path.open("rb") as fh:
        magic = fh.read(8)
    if path.suffix.lower() in (".xlsx", ".xls", ".xlsm") or magic.startswith(b"PK") or magic.startswith(b"\xd0\xcf\x11\xe0"):
        from python_calamine import CalamineWorkbook
        wb = CalamineWorkbook.from_path(str(path))
        out = []
        for name in wb.sheet_names:                   # first sheet that has a recognisable table wins
            rows = wb.get_sheet_by_name(name).to_python()
            if _header_index(rows) is not None:
                return rows
            out = out or rows
        return out
    raw = path.read_bytes().decode("utf-8-sig", errors="replace")
    dialect = csv.Sniffer().sniff(raw[:5000], delimiters=",;\t") if raw.strip() else csv.excel
    return list(csv.reader(raw.splitlines(), dialect))


def _header_index(rows):
    for i, r in enumerate(rows[:40]):
        found = {_LOOKUP[_key(c)][0] for c in r if _key(c) in _LOOKUP}
        if len(found & set(METRICS)) >= 2:
            return i
    return None


def read_report(path, d_from: date, d_to: date, channel: str | None = None, source: str = "insider_export") -> list[dict]:
    path = Path(path)
    rows = _rows(path)
    h = _header_index(rows)
    if h is None:
        raise ValueError(f"{path.name}: no table with Insider metrics (sent, delivered, opens, clicks...) found")
    colmap = {}
    for j, c in enumerate(rows[h]):
        k = _key(c)
        if k in _LOOKUP:
            f, rank = _LOOKUP[k]
            if f not in colmap or rank < colmap[f][1]:
                colmap[f] = (j, rank)
    col = {f: j for f, (j, _) in colmap.items()}
    guess = channel or ("email" if "email" in path.name.lower() else "sms" if "sms" in path.name.lower()
                        else "whatsapp" if "whatsapp" in path.name.lower() else "journey" if re.search(r"journey|architect", path.name, re.I) else "unknown")
    out = []
    for r in rows[h + 1:]:
        get = lambda f: r[col[f]] if f in col and col[f] < len(r) else None
        vals = {m: _num(get(m)) for m in METRICS}
        if all(v is None for v in vals.values()):
            continue
        name = str(get("name") or "").strip() or ("Overall" if "name" not in col else "")
        if _key(name) in ("total", "totals", "overall", "grandtotal") or not name:
            name = "Overall"
        cid = str(get("campaign_id") or "").strip() or f"{path.stem}:{name}"
        out.append({"source": source, "channel": str(get("channel") or guess).strip().lower(), "campaign_id": cid, "name": name,
                    "subject": get("subject"), "tags": "[]", "started": str(get("started") or ""), "period_from": d_from, "period_to": d_to,
                    **vals, "raw": json.dumps({str(rows[h][j]): (str(v) if v is not None else None) for j, v in enumerate(r) if j < len(rows[h])}, default=str)})
    return out


def segment_files(rows: list[dict], out_dir, as_of) -> list[dict]:
    """rows from pipeline.insider_rows(..., with ids). Writes one CSV per action, test group only."""
    out_dir = Path(out_dir); out_dir.mkdir(parents=True, exist_ok=True)
    cols = ["insider_id", "customer_id", "uuid", "bi_campaign", "bi_group", "bi_action", "bi_reason", "bi_product", "bi_brand", "bi_store", "bi_priority", "bi_as_of"]
    by = {}
    for r in rows:
        if r["grp"] != "test":
            continue
        by.setdefault(r["action"], []).append({"insider_id": r["crm_user_id"], "customer_id": r.get("crm_customer_id") or "", "uuid": r.get("web_uuid") or "",
            "bi_campaign": r["campaign"], "bi_group": "test", "bi_action": r["action"], "bi_reason": (r["reason"] or "")[:250],
            "bi_product": r["suggested_product"] or "", "bi_brand": r["brand"] or "", "bi_store": r["store_code"] or 0,
            "bi_priority": round(float(r["score"] or 0), 2), "bi_as_of": str(r["as_of"])})
    files = []
    for action, items in sorted(by.items()):
        p = out_dir / f"insider_segment_{action}_{as_of}.csv"
        with p.open("w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=cols); w.writeheader(); w.writerows(items)
        files.append({"action": action, "users": len(items), "file": str(p)})
    return files
