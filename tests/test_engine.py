def test_recommendations(env):
    from beautyintel.tenancy import connect
    con = connect("ret_a", read_only=True)
    n, hold = con.execute("select count(*), avg((grp='holdout')::int) from core.recommendation").fetchone()
    assert n > 100
    assert 0.05 < hold < 0.15
    back = con.execute("select count(*) from core.recommendation r join core.back_now b on b.card_pid = r.customer_key where r.action <> 'second_visit'").fetchone()[0]
    assert back == 0, "customers already back must not be targeted"
    staff = con.execute("select count(*) from core.recommendation r join core.customer c on c.customer_key = r.customer_key where c.is_staff_or_pro").fetchone()[0]
    assert staff == 0
    assert con.execute("select count(*) from core.recommendation where action not in ('second_visit','christmas_comeback','replenish','win_back')").fetchone()[0] == 0


def test_holdout_is_stable(env):
    from beautyintel import pipeline
    from beautyintel.tenancy import connect
    con = connect("ret_b", read_only=True)
    a = dict(con.execute("select customer_key, grp from core.recommendation").fetchall()); con.close()
    pipeline.build("ret_b", log=lambda *_: None)
    con = connect("ret_b", read_only=True)
    b = dict(con.execute("select customer_key, grp from core.recommendation").fetchall()); con.close()
    assert a == b


def test_export_and_measure(env):
    from beautyintel import pipeline
    r = pipeline.export("ret_a", per_store=5)
    assert r["to_contact"] > 0
    m = pipeline.measure("ret_a", r["files"]["decision_log"], days=28)
    assert {x["action"] for x in m} <= {"second_visit", "christmas_comeback", "replenish", "win_back"}
    assert all(x["significant"] in (True, False) for x in m)


def test_audience_where_rejects_injection(env):
    import pytest
    from beautyintel.pipeline import audience_where
    assert audience_where({"actions": ["replenish"], "segments": ["VIP"]}) == "action in ('replenish') and rfm_status in ('VIP')"
    with pytest.raises(ValueError):
        audience_where({"actions": ["replenish", "drop table"]})
    with pytest.raises(ValueError):
        audience_where({"brand": "X'; drop table core.customer; --"})


def test_usage_override_applies(env):
    from beautyintel import pipeline
    from beautyintel.tenancy import connect
    pipeline.set_usage_override("ret_c", "MAQUILLAGE", "YEUX", 45)
    pipeline.build("ret_c", log=lambda *_: None)
    con = connect("ret_c", read_only=True)
    d = con.execute("""select distinct usage_days, usage_source from core.variant_usage u join core.variant v using (retek_id)
                       where v.axe='MAQUILLAGE' and v.famille='YEUX'""").fetchall()
    assert d == [(45, "override")]
