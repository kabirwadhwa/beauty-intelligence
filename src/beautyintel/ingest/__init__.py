"""Source adapters. Each one validates its file, pseudonymises identifiers on the way in, replaces its own
batch (idempotent reloads) and records the load in ops.load_log."""
from __future__ import annotations
import hashlib
from pathlib import Path


class ValidationError(ValueError):
    pass


def sha256(path: str | Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def log_load(con, kind: str, batch: str, path: str | Path, rows: int, note: str = "") -> None:
    con.execute("""create table if not exists ops.load_log(kind varchar, batch varchar, file varchar, sha256 varchar,
                   rows bigint, note varchar, loaded_at timestamp default current_timestamp)""")
    con.execute("delete from ops.load_log where kind=? and batch=?", [kind, batch])
    con.execute("insert into ops.load_log(kind,batch,file,sha256,rows,note) values (?,?,?,?,?,?)",
                [kind, batch, Path(path).name, sha256(path), rows, note])


def require_columns(found, required, source):
    missing = [c for c in required if c not in found]
    if missing:
        raise ValidationError(f"{source}: missing columns {missing}; found {list(found)}")
