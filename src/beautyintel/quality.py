"""Data checks: what is loaded, what is missing, and which comparisons are therefore not possible.
The app and the CLI print these instead of notes written by hand, which go stale."""
from __future__ import annotations
import datetime as dt


def date_gaps(days: list[dt.date]) -> list[tuple[dt.date, dt.date]]:
    """Runs of missing days between the first and last loaded day."""
    out, days = [], sorted(set(days))
    for a, b in zip(days, days[1:]):
        if (b - a).days > 1:
            out.append((a + dt.timedelta(days=1), b - dt.timedelta(days=1)))
    return out


def report(con) -> dict:
    days = [r[0] for r in con.execute("select distinct txn_date from core.transaction order by 1").fetchall()]
    if not days:
        return {"from": None, "to": None, "gaps": [], "partial_weeks": [], "weeks_without_last_year": [], "warnings": ["no till data loaded"]}
    have = set(days)
    weeks: dict[tuple[int, int], int] = {}
    for d in days:
        k = d.isocalendar()[:2]
        weeks[k] = weeks.get(k, 0) + 1
    full = {k for k, n in weeks.items() if n == 7}
    fmt = lambda k: f"{k[0]}-W{k[1]:02d}"
    last_year = max(k[0] for k in weeks)
    no_ly = [fmt(k) for k in sorted(full) if k[0] == last_year and (k[0] - 1, k[1]) not in full]
    gaps = date_gaps(days)
    warnings = [f"No till data from {a} to {b} ({(b - a).days + 1} days)" for a, b in gaps]
    r = con.execute("""select avg((card_pid is null)::int), avg((net < 0)::int) from core.transaction""").fetchone()
    if r[0] and r[0] > .35:
        warnings.append(f"{r[0]:.0%} of tickets have no card: customer figures cover a minority of sales")
    dated = con.execute("select count(*) from core.transaction_line where brand is null or brand = ''").fetchone()[0]
    return {"from": str(days[0]), "to": str(days[-1]), "days": len(have), "gaps": [[str(a), str(b)] for a, b in gaps],
            "partial_weeks": [fmt(k) for k in sorted(weeks) if k not in full], "weeks_without_last_year": no_ly,
            "tickets_without_card": round(r[0], 4), "lines_without_brand": dated, "warnings": warnings}
