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


def _daily_workbook(path, sheets):
    import openpyxl
    from beautyintel.ingest.pbi import COLS
    wb = openpyxl.Workbook(); wb.remove(wb.active)
    for i, rows in enumerate(sheets):
        ws = wb.create_sheet(f"Part {i + 1}")
        for r in ([COLS] if i == 0 else []) + rows:
            ws.append(r)
    wb.create_sheet("Notes").append(["Made for a test"])
    wb.save(path)


def test_daily_extract_over_several_sheets_is_the_same_by_both_readers(env, tmp_path, monkeypatch):
    from beautyintel.ingest import pbi
    from beautyintel.tenancy import connect
    line = lambda t, amt, card="9990000000001", lib="CRÈME & CO 50ML": [t, card, 2000, 10, lib, "BRAND", "SOIN", "SOIN VISAGE", 1, amt, 0, "SELECTIF", 46000, 7, "OFFRE", 12]
    f = tmp_path / "daily.xlsx"
    _daily_workbook(f, [[line(910000001, 10.5), line(910000002, 20, None)], [line(910000003, 30), ["Total", *[None] * 8, 60.5, *[None] * 6]]])
    con = connect("ret_c", with_pid=True); got = []
    try:
        for limit in (10 ** 12, 0):
            monkeypatch.setattr(pbi, "STREAM_ABOVE", limit)
            assert pbi.load(con, f, "two-readers")["ignored_sheets"] == ["Notes"]
            got.append(con.execute("select * from raw.pbi_line where batch = 'two-readers' order by ticket_id").fetchall())
    finally:
        con.execute("delete from raw.pbi_line where batch = 'two-readers'"); con.execute("delete from ops.load_log where batch = 'two-readers'"); con.close()
    assert got[0] == got[1] and len(got[0]) == 3
    assert [r[6] for r in got[0]] == [10.5, 20, 30] and got[0][1][2] is None and got[0][0][11] == "CRÈME & CO 50ML"
