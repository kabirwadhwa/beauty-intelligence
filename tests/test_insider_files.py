import csv
from datetime import date

from openpyxl import Workbook

from beautyintel.connectors.insider_files import read_report, segment_files, _num


def test_number_formats():
    assert _num("1 234,56 €") == 1234.56 and _num("1,234.56") == 1234.56 and _num("12,5%") == 12.5 and _num("2,500") == 2500 and _num("-") is None


def test_xlsx_with_title_block(tmp_path):
    wb = Workbook(); ws = wb.active
    ws.append(["Email Campaign Analytics"]); ws.append(["Date interval", "01/12/2026 - 07/12/2026"]); ws.append([])
    ws.append(["Campaign ID", "Campaign Name", "Subject", "Sent", "Delivered", "Unique Opens", "Total Opens", "Unique Clicks", "Conversions", "Revenue", "Unsubscribers", "Bounces"])
    ws.append([11, "Xmas gift guide", "Vos cadeaux", 1000, 980, 300, 450, 40, 5, "1 234,50", 2, 20])
    ws.append(["", "Total", "", 1000, 980, 300, 450, 40, 5, 1234.5, 2, 20])
    p = tmp_path / "email_campaign_analytics.xlsx"; wb.save(p)
    rows = read_report(p, date(2026, 12, 1), date(2026, 12, 7))
    assert len(rows) == 2 and rows[0]["channel"] == "email" and rows[0]["opens"] == 300 and rows[0]["revenue"] == 1234.5
    assert rows[1]["name"] == "Overall"


def test_french_semicolon_csv(tmp_path):
    p = tmp_path / "journeys.csv"
    p.write_text("Nom;Canal;Envoyés;Délivrés;Clics;Conversions;Revenus\nReplenish;whatsapp;50;49;9;2;120,5\n", encoding="utf-8")
    r = read_report(p, date(2026, 12, 1), date(2026, 12, 7))[0]
    assert (r["name"], r["channel"], r["sent"], r["clicks"], r["revenue"]) == ("Replenish", "whatsapp", 50, 9, 120.5)


def test_segment_files_leave_holdout_out(tmp_path):
    base = dict(campaign="xmas26", reason="r", suggested_product="p", brand="b", store_code=None, score=1.234, as_of=date(2026, 12, 7), crm_customer_id="C", web_uuid="")
    rows = [dict(base, crm_user_id="a", action="replenish", grp="test"), dict(base, crm_user_id="b", action="replenish", grp="holdout"),
            dict(base, crm_user_id="c", action="win_back", grp="test")]
    files = segment_files(rows, tmp_path, "2026-12-07")
    assert {f["action"]: f["users"] for f in files} == {"replenish": 1, "win_back": 1}
    got = list(csv.DictReader(open(files[0]["file"])))
    assert got[0]["insider_id"] == "a" and got[0]["bi_store"] == "0"


def test_engine_rows_with_ids(env):
    from beautyintel import pipeline
    r = pipeline.insider_rows("ret_a", limit=3, with_ids=True)
    assert r and "crm_customer_id" in r[0]


def test_upload_without_extension(tmp_path):
    wb = Workbook(); ws = wb.active
    ws.append(["Campaign Name", "Sent", "Delivered", "Unique Clicks"]); ws.append(["A", 10, 9, 1])
    p = tmp_path / "x.xlsx"; wb.save(p); q = tmp_path / "file_abc"; q.write_bytes(p.read_bytes())
    assert read_report(q, date(2026, 12, 1), date(2026, 12, 7))[0]["sent"] == 10


def test_insider_comparison_report_variants_and_send_dates(tmp_path):
    wb = Workbook(); ws = wb.active
    ws.append(["Campaign Name", "Sent date & time (local)", "Subject", "Campaign Tag", "Campaign ID", "Sent", "Delivered", "Unique Open", "Unique Clicks", "Conversion", "Revenue"])
    ws.append(["Promo", "10.04.2026 09:00:01", "A", "", "5669.0", 100, 99, 30, 5, 1, "1,493 EUR"])
    ws.append(["Promo", "10.04.2026 09:00:01", "B", "", "5669.0", 100, 98, 31, 6, 2, 20.5])
    p = tmp_path / "Email Campaign" ; p.mkdir(); f = p / "campaign-comparison-report.xlsx"; wb.save(f)
    r = read_report(f)
    assert [x["campaign_id"] for x in r] == ["5669", "5669/v2"] and r[0]["period_from"] == date(2026, 4, 10) and r[0]["channel"] == "email" and r[0]["revenue"] == 1493
