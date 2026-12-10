from datetime import date

from openpyxl import Workbook

from beautyintel.connectors.media_files import read_media


def test_meta_csv_french(tmp_path):
    p = tmp_path / "meta.csv"
    p.write_text("Jour,Nom de la campagne,Montant dépensé (EUR),Impressions,Clics sur un lien,Achats,Valeur de conversion des achats\n"
                 "2026-12-01,Xmas prospecting,120.50,10000,250,4,380.00\n2026-12-02,Xmas prospecting,99.5,9000,200,,\n", encoding="utf-8")
    r = read_media(p)
    assert r[0]["platform"] == "meta" and r[0]["day"] == date(2026, 12, 1) and r[0]["spend"] == 120.5 and r[0]["revenue"] == 380 and len(r) == 2


def test_google_ads_with_title_rows_and_total(tmp_path):
    p = tmp_path / "Campaign report.csv"
    p.write_text("Campaign report\n\"1 December 2026 - 7 December 2026\"\nDay,Campaign,Currency code,Cost,Impr.,Clicks,Conversions,Conv. value\n"
                 "2026-12-01,Brand search,EUR,\"1,234.50\",5000,800,30,\"2,900.00\"\nTotal: Account,,,1234.5,5000,800,30,2900\n", encoding="utf-8")
    r = read_media(p)
    assert len(r) == 1 and r[0]["platform"] == "google_ads" and r[0]["spend"] == 1234.5 and r[0]["revenue"] == 2900 and r[0]["currency"] == "EUR"


def test_ga4_comments_and_compact_dates(tmp_path):
    p = tmp_path / "ga4.csv"
    p.write_text("# ----------------------------------------\n# Traffic acquisition\n# Start date: 20261201\n# End date: 20261207\n"
                 "Date,Session source / medium,Sessions,Key events,Total revenue\n20261201,google / cpc,1500,40,3200.5\n", encoding="utf-8")
    r = read_media(p)[0]
    assert (r["platform"], r["day"], r["campaign"], r["sessions"], r["revenue"]) == ("ga4", date(2026, 12, 1), "google / cpc", 1500, 3200.5)


def test_meta_xlsx_dates(tmp_path):
    wb = Workbook(); ws = wb.active
    ws.append(["Reporting starts", "Campaign name", "Amount spent (EUR)", "Impressions", "Link clicks"]); ws.append([date(2026, 12, 3), "Retarget", 50, 4000, 90])
    p = tmp_path / "upload_no_ext"; wb.save(tmp_path / "m.xlsx"); p.write_bytes((tmp_path / "m.xlsx").read_bytes())
    r = read_media(p)[0]
    assert r["day"] == date(2026, 12, 3) and r["platform"] == "meta"


def test_saved_idempotently(env, tmp_path):
    from beautyintel import pipeline
    from beautyintel.tenancy import connect
    p = tmp_path / "meta.csv"
    p.write_text("Day,Campaign name,Amount spent (EUR),Impressions,Link clicks\n2026-12-01,A,10,100,5\n2026-12-02,A,20,200,6\n")
    rows = read_media(p); pipeline.save_media("ret_b", rows); pipeline.save_media("ret_b", rows)
    con = connect("ret_b", read_only=True); n, s = con.execute("select count(*), sum(spend) from ops.media_daily").fetchone(); con.close()
    assert (n, s) == (2, 30)
