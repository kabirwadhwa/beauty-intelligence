"""The contact rules on a hand-made shop, one customer per rule."""
import datetime as dt

import pytest

AS_OF = dt.date(2026, 12, 20)
SKIN = (1, "MAISON CREME JOUR 50ML POT", "MAISON", "SOIN", "SOIN VISAGE")       # clock: 80 days
SKIN2 = (2, "PETALE SERUM 30ML FL", "PETALE", "SOIN", "SOIN VISAGE")            # clock: 48 days
SCENT = (3, "NOCTIS BIJOU", "NOCTIS", "ALCOOL", "ALCOOL")                       # no size, so no clock
GIFT = (4, "CN25 COFFRET EDP 50ML+LAIT 75ML", "NOCTIS", "ALCOOL", "COFFRET ALCOOL")

# customer: (segment, [(days before AS_OF, product)])
SHOP = {
    "june_buyer": ("REGULAR", [(375, SCENT), (170, SCENT)]),                 # last Christmas and June: comeback, not lapsed
    "november_buyer": ("REGULAR", [(375, SCENT), (45, SCENT)]),              # already shopped this season
    "just_bought": ("REGULAR", [(375, SCENT), (5, SCENT)]),
    "gifter": ("ONE-OFFS", [(370, GIFT)]),
    "cream_due": ("REGULAR", [(250, SCENT), (75, SKIN)]),                    # runs out in 5 days
    "cream_rebought": ("REGULAR", [(300, SCENT), (130, SKIN), (40, SKIN2)]),  # another face care since: next due in 8 days, from the serum
    "cream_fresh": ("REGULAR", [(170, SCENT), (130, SKIN), (33, SKIN)]),     # rebought 33 days ago: nothing due
    "newcomer": ("NEW", [(20, SCENT)]),
    "gone": ("REGULAR", [(250, SCENT), (200, SCENT)]),
    "active": ("REGULAR", [(120, SCENT), (60, SCENT)]),                      # nothing to say
    "keen_client": ("VIP", [(d, SCENT) for d in range(60, 390, 14)]),        # 24 tickets over a year is not staff
    "staff": ("REGULAR", [(d, SCENT) for d in range(200, 230)]),
}


@pytest.fixture(scope="module")
def recs(env):
    from beautyintel import pipeline, serving
    from beautyintel.tenancy import connect
    con = connect("ret_d")
    con.execute("create or replace table raw.crm_customer(crm_user_id varchar, crm_customer_id varchar, web_uuid varchar, card_pid varchar, rfm_status varchar, preferred_store int, loaded_on date)")
    con.execute("""create or replace table raw.pbi_line(batch varchar, ticket_id bigint, card_pid varchar, store_code int, retek_id bigint, qty double, amount_ttc double, txn_date date,
        promo_id int, promo_desc varchar, promo_flag int, designation varchar, brand varchar, brand_code int, diffusion varchar, axe varchar, famille varchar)""")
    t = 0
    def line(card, day, p, batch="b1", ticket=None):
        con.execute("insert into raw.pbi_line values (?,?,?,2000,?,1,100,?,null,null,0,?,?,1,'SELECTIF',?,?)", [batch, ticket or t, card, p[0], day, p[1], p[2], p[3], p[4]])
    for card, (seg, buys) in SHOP.items():
        con.execute("insert into raw.crm_customer values (?,?,null,?,?,2000,current_date)", ["u-" + card, "c-" + card, card, seg])
        for ago, p in buys:
            t += 1; line(card, AS_OF - dt.timedelta(days=ago), p)
    t += 1; line(None, AS_OF, SCENT); line(None, AS_OF, SKIN)
    line(None, AS_OF, SCENT, batch="a0")          # the same ticket again, in a partial overlapping extract
    con.execute("create schema if not exists ops; create table if not exists ops.load_log(kind varchar, batch varchar, file varchar, sha256 varchar, rows bigint, note varchar, loaded_at timestamp)")
    con.close()
    pipeline.build("ret_d", log=lambda *_: None)
    con = connect("ret_d", read_only=True)
    out = {r[0]: r[1:] for r in con.execute("select customer_key, action, reason, suggested_product from core.recommendation").fetchall()}
    out["_last_day_net"] = con.execute("select sum(net) from core.transaction where txn_date = ?", [AS_OF]).fetchone()[0]
    con.close()
    return out


@pytest.mark.parametrize("card,action", [("june_buyer", "christmas_comeback"), ("gifter", "christmas_comeback"), ("cream_due", "replenish"), ("cream_rebought", "replenish"),
                                         ("newcomer", "second_visit"), ("gone", "win_back")])
def test_action(recs, card, action):
    assert recs[card][0] == action


@pytest.mark.parametrize("card", ["november_buyer", "just_bought", "cream_fresh", "active", "staff"])
def test_left_alone(recs, card):
    assert card not in recs


def test_a_rebuy_moves_the_clock(recs):
    assert recs["cream_rebought"][2] == SKIN2[1]


def test_reason_states_the_last_visit(recs):
    assert recs["gone"][1] == "NOCTIS buyer, last seen Jun 2026"


def test_a_frequent_client_is_not_staff(env, recs):
    from beautyintel.tenancy import connect
    con = connect("ret_d", read_only=True)
    r = dict(con.execute("select customer_key, is_staff_or_pro from core.customer where customer_key in ('keen_client', 'staff')").fetchall()); con.close()
    assert r == {"keen_client": False, "staff": True}


def test_overlapping_extracts_count_once(recs):
    assert recs["_last_day_net"] == 200
