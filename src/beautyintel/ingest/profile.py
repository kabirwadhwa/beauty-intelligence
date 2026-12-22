"""Customer profile export (CSV) with the loyalty tier, one row per card. Fills raw.crm_profile. A file without the
tier column still tells which cards the CRM can reach."""
from __future__ import annotations
from pathlib import Path

from . import ValidationError, log_load, require_columns


def load(con, path: str | Path, card: str = "Card Number", tier: str = "Tier Name") -> dict:
    path = str(path)
    head = [r[0] for r in con.execute("describe select * from read_csv(?, header=true, all_varchar=true) limit 0", [path]).fetchall()]
    require_columns(head, [card], Path(path).name)
    t = f'nullif(trim("{tier}"), \'\')' if tier in head else "null"
    con.execute("create table if not exists raw.crm_profile(card_pid varchar, tier varchar, batch varchar)")
    batch = "tier" if tier in head else "reach"
    con.execute("begin")
    try:
        con.execute("delete from raw.crm_profile where batch = ?", [batch])
        con.execute(f"""insert into raw.crm_profile select pid(card), any_value(tier), ? from (select trim("{card}") card, {t} tier
            from read_csv(?, header=true, all_varchar=true) where trim(coalesce("{card}", '')) <> '') group by card""", [batch, path])
        n, nt = con.execute("select count(*), count(tier) from raw.crm_profile where batch = ?", [batch]).fetchone()
        if n == 0:
            raise ValidationError(f"{Path(path).name}: no cards")
        log_load(con, "crm_profile", batch, path, n, f"{nt} with a tier")
        con.execute("commit")
    except Exception:
        con.execute("rollback")
        raise
    return {"cards": n, "with_tier": nt}
