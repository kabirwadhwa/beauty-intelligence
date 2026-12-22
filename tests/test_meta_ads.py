"""Meta connector replies to the app's ads.json. All figures are made up."""
import json

import duckdb
import pytest

from beautyintel.connectors.meta_ads import blind_days, build_snapshot, entities, media_rows, number, till_check


def row(name, day="2026-01-01", spend=100, buy=2, val=300, **kw):
    return {"name": name, "date_start": day, "amount_spent": {"value": str(spend), "unit": "EUR"}, "impressions": "1000", "link_click": 50,
            "landing_page_view": 20, "omni_purchase": buy, "omni_purchase_values": {"value": str(val)}, **kw}


def reply(rows):
    return json.dumps({"ad_entities": json.dumps(rows)})


@pytest.fixture
def folder(tmp_path):
    camp = [row("x_promo", "2026-01-01"), row("x_promo", "2026-01-02", buy=None, val=None), row("x_brandpush", "2026-01-03")]
    files = {"campaign_daily": camp, "account_daily": camp,
             "ads": [row("2026_image_offer", spend=600, campaign_name="x_promo")], "adsets": [row("a_broad_1", spend=300, campaign_name="x_promo")],
             "placements": [row("x_promo", spend=300, publisher_platform="facebook", platform_position="feed")],
             "demographics": [row("x_promo", spend=300, age="25-34", gender="female")]}
    files["ads"][0]["amount_spent"] = "300"
    for k, v in files.items():
        (tmp_path / f"{k}.json").write_text(reply(v))
    (tmp_path / "ga4_ads.json").write_text(json.dumps({"data": {"data": [["Date", "c", "a", "s", "t", "r"], ["2026-01-01", "x_promo", "2026_image_offer", 30, 1, 80.5], ["2026-01-02", "x_promo", "2026_image_offer", 30, 1, 60]]}}))
    (tmp_path / "ga4_site.json").write_text(json.dumps({"data": {"data": [["Date", "ch", "s", "t", "r"], ["2026-01-01", "Paid", 500, 10, 900], ["2026-01-02", "Paid", 500, 12, 950]]}}))
    (tmp_path / "config.json").write_text(json.dumps({"account": "Demo", "from": "2026-01-01", "to": "2026-01-04", "launch": "brandpush", "strip": "x_", "names": {"promo": "Offers"}, "monthly_reach": {"2026-01": 1500}}))
    return tmp_path


def test_number():
    assert [number(v) for v in (None, "", "1.5", 2, {"value": "3.5"}, "n/a")] == [0, 0, 1.5, 2, 3.5, 0]


def test_a_cut_reply_is_refused():
    with pytest.raises(ValueError, match="more pages"):
        entities({"ad_entities": "[]", "pagination": {"next_cursor": "abc"}})


def test_snapshot(folder):
    A = build_snapshot(folder)
    assert A["total"]["spend"] == 300 and A["total"]["launch"] == 100 and len(A["daily"]) == 4 and A["daily"][3]["spend"] == 0
    promo, launch = A["campaigns"]
    assert (promo["n"], promo["kind"], promo["ga_rev"], promo["d1"]) == ("Offers", "promo", 140.5, "2026-01-02") and launch["kind"] == "launch"
    assert A["blind"]["days"] == ["2026-01-02"] and A["blind"]["site_tx"] == 12
    assert A["months"][0]["freq"] == 2 and "account_id" not in A


def test_levels_must_agree(folder):
    (folder / "placements.json").write_text(reply([row("x_promo", spend=10, publisher_platform="facebook", platform_position="feed")]))
    with pytest.raises(ValueError, match="placements.json"):
        build_snapshot(folder)


def test_blind_days_need_spend_and_site_orders():
    d = lambda k, spend, buy, tx: {"d": k, "spend": spend, "buy": buy, "site_tx": tx}
    assert blind_days([d("a", 10, 0, 5), d("b", 0, 0, 5), d("c", 10, 1, 5), d("e", 10, 0, 0)]) == ["a"]


def test_media_rows_add_platforms_together():
    r = media_rows([row("c", spend=10), row("c", spend=5)])
    assert len(r) == 1 and r[0]["spend"] == 15 and r[0]["conversions"] == 4 and r[0]["platform"] == "meta"


def test_till_check_allows_for_the_season():
    con = duckdb.connect()
    con.execute("create schema core; create table core.store(store_code int, channel varchar); insert into core.store values (1,'store'),(2,'e-shop')")
    con.execute("create table core.transaction_line(store_code int, txn_date date, brand varchar, designation varchar, amount_ttc double)")
    con.execute("""insert into core.transaction_line values (1,'2026-01-01','B','NEW CREAM',100),(1,'2026-01-01','C','OTHER',900),
        (1,'2026-01-11','B','NEW CREAM',200),(2,'2026-01-11','B','NEW CREAM',50),(1,'2026-01-11','B','OLD CREAM',999),(1,'2026-01-11','C','OTHER',751)""")
    l = {"name": "New", "brand": "B", "like": ["%NEW%"], "from": "2026-01-11", "to": "2026-01-20", "till_to": "2026-01-15", "base_from": "2026-01-01", "base_to": "2026-01-05"}
    assert till_check(con, l) == {"stores": 200, "eshop": 50, "expected": 200, "extra": 50, "days": 5, "days_ads": 10}
    with pytest.raises(ValueError, match="no till sales"):
        till_check(con, {**l, "from": "2026-02-01", "till_to": "2026-02-02"})
