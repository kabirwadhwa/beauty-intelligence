import os
import pytest


@pytest.fixture(scope="session")
def env(tmp_path_factory):
    root = tmp_path_factory.mktemp("bi")
    os.environ.update(BI_HOME=str(root), BI_DATA_DIR=str(root / "data"), BI_KEY_DIR=str(root / "secrets"),
                      BI_EXPORT_DIR=str(root / "exports"), BI_CONTROL_DB=str(root / "control.duckdb"), BI_TENANTS=str(root / "tenants.yaml"))
    (root / "tenants.yaml").write_text("""tenants:
  ret_a: {name: Retailer A, eshop_store_codes: [1050], benchmark_opt_in: true}
  ret_b: {name: Retailer B, eshop_store_codes: [1050], benchmark_opt_in: true}
  ret_c: {name: Retailer C, eshop_store_codes: [1050], benchmark_opt_in: true}
  ret_d: {name: Retailer D, eshop_store_codes: [1050], benchmark_opt_in: false}
""")
    from beautyintel.synthetic import generate
    from beautyintel.tenancy import connect
    from beautyintel.ingest import asw, crm
    from beautyintel import pipeline
    for i, t in enumerate(["ret_a", "ret_b", "ret_c"]):
        src = generate(root / "src" / t, customers=1500, seed=i + 1)
        con = connect(t, with_pid=True)
        asw.load(con, f"{src['dir']}/Detail.csv", f"{src['dir']}/Rapport IT.csv", "syn")
        crm.load(con, f"{src['dir']}/customers.csv")
        con.close()
        pipeline.build(t, log=lambda *_: None)
    return root
