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
    "tags": ["tags", "campaigntag", "tag"],
    "started": ["sentdatetimelocal", "senddate", "sentdate", "startson", "starson", "startdate", "date", "launchdate", "datedenvoi"],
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
        return _xlsx_rows(path)
    raw = path.read_bytes().decode("utf-8-sig", errors="replace")
    dialect = csv.Sniffer().sniff(raw[:5000], delimiters=",;\t") if raw.strip() else csv.excel
    return list(csv.reader(raw.splitlines(), dialect))


def _xlsx_rows(path: Path) -> list[list]:
    """First sheet with a recognisable table. calamine first; openpyxl when calamine can't read the sheet
    (Insider's SMS and WhatsApp exports declare a sheet range calamine rejects)."""
    from python_calamine import CalamineWorkbook
    names, read = [], None
    try:
        wb = CalamineWorkbook.from_path(str(path)); names = wb.sheet_names
        read = lambda n: wb.get_sheet_by_name(n).to_python()
    except Exception:
        pass
    out = []
    owb = None
    for name in names or [None]:
        rows = None
        try:
            rows = read(name) if read and name else None
        except Exception:
            rows = None
        if rows is None:
            import openpyxl
            owb = owb or openpyxl.load_workbook(path, read_only=True, data_only=True)
            for n in ([name] if name else owb.sheetnames):
                rows = [list(r) for r in owb[n].iter_rows(values_only=True)]
                if _header_index(rows) is not None:
                    return rows
            continue
        if _header_index(rows) is not None:
            return rows
        out = out or rows
    return out


def _day(v):
    from datetime import datetime as _dt
    if isinstance(v, _dt):
        return v.date()
    if isinstance(v, date):
        return v
    s = str(v or "").strip()
    for fmt in ("%d.%m.%Y %H:%M:%S", "%d.%m.%Y %H:%M", "%d.%m.%Y", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%d/%m/%Y %H:%M", "%d/%m/%Y"):
        try:
            return _dt.strptime(s, fmt).date()
        except ValueError:
            pass
    return None


def _header_index(rows):
    for i, r in enumerate(rows[:40]):
        found = {_LOOKUP[_key(c)][0] for c in r if _key(c) in _LOOKUP}
        if len(found & set(METRICS)) >= 2:
            return i
    return None


def read_report(path, d_from: date | None = None, d_to: date | None = None, channel: str | None = None, source: str = "insider_export") -> list[dict]:
    """One row per campaign. Period = the campaign's send date when the export has one, else d_from..d_to."""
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
    where = str(path).lower()
    guess = channel or ("whatsapp" if "whatsapp" in where else "sms" if "sms" in where else "email" if re.search(r"e-?mail|campaign-comparison", where)
                        else "journey" if re.search(r"journey|architect", where) else "unknown")
    out, seen = [], {}
    for r in rows[h + 1:]:
        get = lambda f: r[col[f]] if f in col and col[f] < len(r) else None
        vals = {m: _num(get(m)) for m in METRICS}
        if all(v is None for v in vals.values()):
            continue
        name = str(get("name") or "").strip() or ("Overall" if "name" not in col else "")
        if _key(name) in ("total", "totals", "overall", "grandtotal") or not name:
            name = "Overall"
        cid = str(get("campaign_id") or "").strip() or f"{path.stem}:{name}"
        sent_on = _day(get("started"))
        p0, p1 = (sent_on, sent_on) if sent_on else (d_from, d_to)
        if p0 is None:
            raise ValueError(f"{path.name}: no send date column, pass --from and --to")
        cid = re.sub(r"\.0$", "", cid)
        k = (cid, p0); seen[k] = seen.get(k, 0) + 1
        if seen[k] > 1:                                # A/B variants share a campaign id: keep each as its own row
            cid = f"{cid}/v{seen[k]}"
        out.append({"source": source, "channel": str(get("channel") or guess).strip().lower(), "campaign_id": cid, "name": name,
                    "subject": get("subject"), "tags": json.dumps([t.strip() for t in str(get("tags") or "").split(",") if t.strip()]), "started": str(sent_on or get("started") or ""), "period_from": p0, "period_to": p1,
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
