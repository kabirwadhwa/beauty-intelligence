from datetime import date

from beautyintel.connectors.ga4_supermetrics import build_snapshot, norm_brand, parse_reply, query_plan, stale_campaign

PLAIN = {"success": True, "data": {"status": "completed", "data": "[2]{itemBrand,itemsViewed,itemPurchaseQuantity,itemRevenue}:\n  YVES SAINT LAURENT,100,2,50\n  Yves Saint Laurent,20,1,10"}}
COMPARE = ('[3]:\n  - [9]: Date,Sessions,Comparison value Sessions,Add-to-carts,Comparison value Add-to-carts,Transactions,Comparison value Transactions,Purchase revenue,Comparison value Purchase revenue\n'
           '  - [9]: 2026-11-02,20,25,2,3,1,1,90,110\n  - [9]: 2026-11-01,10,12,1,2,1,\"\",50,null')
CHANNELS = '[2]:\n  - [11]: Ch,S,S,A,A,C,C,T,T,R,R\n  - [11]: "Social Organic ",500,600,1,1,1,1,2,2,90,80\n  - [11]: CRM,1000,900,5,5,1,1,10,12,900,1000'


def test_parse_both_shapes():
    assert parse_reply(PLAIN)[1] == ["YVES SAINT LAURENT", "100", "2", "50"]
    rows = parse_reply(COMPARE)
    assert rows[0][0] == "Date" and rows[2][6] == ""


def test_snapshot_merges_brands_and_joins_insider():
    W = build_snapshot({"brands_ty": PLAIN, "daily": COMPARE, "channels": CHANNELS,
                        "campaigns": "[2]{sessionCampaignName,sessions,transactions,purchaseRevenue}:\n  2611_W46_MFR_SMS_Tuesday,100,4,400\n  2609_W37_MFR_EML_Tuesday_Frenchdays,50,1,80"},
                       property_id="p", property_name="x", start=date(2026, 11, 1), end=date(2026, 11, 2),
                       insider=[{"name": "2611_W46_MFR_SMS_Tuesday", "rev": 2000, "conv": 10, "sent": 5000, "d": "2026-11-10"}])
    assert W["brands"] == [dict(b="YVES SAINT LAURENT", v=120, u=3, rev=60, v_ly=None, u_ly=None, rev_ly=None)]
    assert [d["d"] for d in W["daily"]] == ["2026-11-01", "2026-11-02"] and W["daily"][0]["tx_ly"] is None and W["daily"][0]["rev_ly"] is None
    assert W["channels"][0]["ch"] == "Social Organic" and W["channels"][1]["rev_ly"] == 1000
    c = {x["name"]: x for x in W["campaigns"]}
    assert c["2611_W46_MFR_SMS_Tuesday"]["ins_rev"] == 2000 and c["2611_W46_MFR_SMS_Tuesday"]["ch"] == "sms"
    assert c["2609_W37_MFR_EML_Tuesday_Frenchdays"]["stale"] and not c["2611_W46_MFR_SMS_Tuesday"]["stale"]


def test_plan_and_helpers():
    plan = {q["section"]: q for q in query_plan(date(2026, 11, 1), date(2026, 12, 18), "c_grp", "ISD")}
    assert plan["brands_ly"]["start_date"] == "2025-11-02" and plan["daily"]["compare_type"] == "prev_year_weekday"
    assert plan["channels"]["fields"].startswith("c_grp,") and plan["campaigns"]["filters"] == "sessionSource == ISD"
    assert norm_brand("Lancôme ") == "LANCOME" and not stale_campaign("Birthday_D0", date(2026, 11, 1))
