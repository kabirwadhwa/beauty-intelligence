import re
import pytest


def test_number_format_and_footer(env):
    from beautyintel.tenancy import connect
    con = connect("ret_a", read_only=True)
    n_footer = con.execute("select count(*) from raw.asw_detail where retek_id is null").fetchone()[0]
    neg = con.execute("select min(amount_ttc) from raw.asw_detail where promo_flag = -1").fetchone()[0]
    big = con.execute("select min(ticket_id) from raw.asw_detail").fetchone()[0]
    assert n_footer == 0
    assert neg < 0
    assert big > 400_000_000


def test_no_clear_card_numbers_anywhere(env):
    from beautyintel.tenancy import connect
    con = connect("ret_a", read_only=True)
    cols = con.execute("select table_schema, table_name, column_name from information_schema.columns where data_type = 'VARCHAR'").fetchall()
    for s, t, c in cols:
        hit = con.execute(f'select count(*) from {s}."{t}" where regexp_matches("{c}", \'^999\\d{{10}}$\')').fetchone()[0]
        assert hit == 0, f"clear card number in {s}.{t}.{c}"


def test_pseudonyms_differ_between_tenants(env):
    from beautyintel.tenancy import make_pid, tenant_key
    a, b = make_pid(tenant_key("ret_a")), make_pid(tenant_key("ret_b"))
    assert a("9990000000001") == a("9990000000001")
    assert a("9990000000001") != b("9990000000001")
    assert a("") is None and a(None) is None


def test_missing_column_is_rejected(env, tmp_path):
    from beautyintel.ingest import ValidationError, crm
    from beautyintel.tenancy import connect
    f = tmp_path / "bad.csv"; f.write_text("Insider Id,Customer Id\nx,y\n")
    con = connect("ret_a", with_pid=True)
    with pytest.raises(ValidationError):
        crm.load(con, f)
    assert con.execute("select count(*) from raw.crm_customer").fetchone()[0] > 0  # previous load untouched
    con.close()


def test_reload_is_idempotent(env):
    from beautyintel.tenancy import connect
    from beautyintel.ingest import asw
    con = connect("ret_a", with_pid=True)
    before = con.execute("select count(*) from raw.asw_detail").fetchone()[0]
    src = env / "src" / "ret_a"
    asw.load(con, src / "Detail.csv", src / "Rapport IT.csv", "syn")
    assert con.execute("select count(*) from raw.asw_detail").fetchone()[0] == before
    con.close()
