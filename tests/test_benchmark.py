import pytest


def test_benchmark_needs_three_retailers(env):
    from beautyintel import benchmark
    benchmark.contribute("ret_a", "2025W47", "2025-11-17", "2025-11-23")
    benchmark.contribute("ret_b", "2025W47", "2025-11-17", "2025-11-23")
    assert benchmark.cohort("2025W47") == []
    benchmark.contribute("ret_c", "2025W47", "2025-11-17", "2025-11-23")
    rows = benchmark.cohort("2025W47", for_tenant="ret_a")
    assert rows and all(r["retailers"] >= 3 for r in rows)
    assert all(set(r) == {"metric", "dim", "retailers", "median", "p25", "p75", "own"} for r in rows)


def test_opt_out_cannot_contribute(env):
    from beautyintel import benchmark
    with pytest.raises(PermissionError):
        benchmark.contribute("ret_d", "2025W47", "2025-11-17", "2025-11-23")
