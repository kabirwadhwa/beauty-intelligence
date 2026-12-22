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


PROMO_ONLY = .05   # a normal week has 8% or more tickets without any promotion


def runs(some: list[str], every: list[str]) -> str:
    """Weeks in words: neighbours in `every` are joined, as in 'W41 to W48 and W02 to W11'."""
    out: list[list[str]] = []
    for w in some:
        if out and every.index(w) == every.index(out[-1][-1]) + 1:
            out[-1].append(w)
        else:
            out.append([w])
    return " and ".join(r[0] if len(r) == 1 else f"{r[0]} to {r[-1]}" for r in out)


def promo_only_weeks(con) -> set[str]:
    """Weeks where most days hold almost only tickets with a promotion. Their totals are too low to compare with a complete week."""
    return {r[0] for r in con.execute("""select strftime(d, '%G-W%V') from (select txn_date d, avg((not has_promo)::int) s, bool_or(has_promo) p from core.transaction group by 1)
        group by 1 having count(*) filter (where p and s < ?) > count(*) / 2""", [PROMO_ONLY]).fetchall()}


def report(con) -> dict:
    days = [r[0] for r in con.execute("select distinct txn_date from core.transaction order by 1").fetchall()]
    if not days:
        return {"from": None, "to": None, "gaps": [], "partial_weeks": [], "weeks_without_last_year": [], "promo_only_weeks": [], "warnings": ["no till data loaded"]}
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
    promo_only = sorted(promo_only_weeks(con) & {fmt(k) for k in full})
    if promo_only:
        warnings.append(f"{len(promo_only)} weeks hold only tickets with a promotion ({runs(promo_only, sorted(fmt(k) for k in full))}): compare them with the promotion tickets of other weeks")
    r = con.execute("""select avg((card_pid is null)::int), avg((net < 0)::int) from core.transaction""").fetchone()
    if r[0] and r[0] > .35:
        warnings.append(f"{r[0]:.0%} of tickets have no card: customer figures cover a minority of sales")
    dated = con.execute("select count(*) from core.transaction_line where brand is null or brand = ''").fetchone()[0]
    return {"from": str(days[0]), "to": str(days[-1]), "days": len(have), "gaps": [[str(a), str(b)] for a, b in gaps],
            "partial_weeks": [fmt(k) for k in sorted(weeks) if k not in full], "weeks_without_last_year": no_ly, "promo_only_weeks": promo_only, "promo_only_text": runs(promo_only, sorted(fmt(k) for k in full)),
            "tickets_without_card": round(r[0], 4), "lines_without_brand": dated, "warnings": warnings}
