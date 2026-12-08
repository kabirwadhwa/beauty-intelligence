"""Settings from environment variables. Nothing secret lives in code or in the repo."""
from __future__ import annotations
import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    data_dir: Path      # one sub-folder per tenant: <data_dir>/<tenant>/warehouse.duckdb
    key_dir: Path       # per-tenant pseudonymisation keys (production: a secret manager mount)
    export_dir: Path    # activation files per tenant
    tenants_file: Path  # tenant registry (YAML)
    control_db: Path    # platform database: API keys, benchmark cohort, knowledge base


def settings() -> Settings:
    root = Path(os.environ.get("BI_HOME", "./var"))
    return Settings(
        data_dir=Path(os.environ.get("BI_DATA_DIR", root / "data")),
        key_dir=Path(os.environ.get("BI_KEY_DIR", root / "secrets")),
        export_dir=Path(os.environ.get("BI_EXPORT_DIR", root / "exports")),
        tenants_file=Path(os.environ.get("BI_TENANTS", "config/tenants.yaml")),
        control_db=Path(os.environ.get("BI_CONTROL_DB", root / "control.duckdb")),
    )
