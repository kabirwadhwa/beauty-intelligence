# Runbook

Environment: `BI_HOME`, or each of `BI_DATA_DIR`, `BI_KEY_DIR`, `BI_EXPORT_DIR`, `BI_CONTROL_DB`, and `BI_TENANTS` (registry YAML).

## Weekly cycle (per tenant)
**One command:** put new files in a folder and run `bi refresh mrn <folder> --app <app data folder>`. It recognises each file by its content, skips what is already loaded, rebuilds, and writes the app's data. It lists any file it could not read. Then run `bi check mrn` and continue at step 3.

The same by hand:
1. Load new data (each load replaces its own batch, so reruns are safe):
   - Back-office: `bi ingest-asw mrn --detail Detail.csv --rapport "Rapport IT.csv" --batch 2026W01-W10`
   - Daily sales: `bi ingest-daily mrn sales_2026-12-08.xlsx ...`
   - Customers: `bi ingest-crm mrn "customers info.csv"`
   - Loyalty tiers or reachable cards: `bi ingest-profile mrn <export.csv>`
   A load stops with a clear message if columns are missing, nothing parses, or over 1% of tickets have no date. Every load is logged in `ops.load_log` with its file hash.
2. Rebuild: `bi run mrn` (add `--set campaign=valentines27 holdout_pct=10` to change parameters).
   App figures: `bi app-data mrn <app data folder>`.
3. Export: `bi export mrn` → CRM audience CSV, holdout list (never send), store lists, decision log.
4. Audience requests from the app/API: `bi fulfil mrn`.
5. After the campaign window: `bi measure mrn exports/mrn/decision_log_<date>.parquet --days 28`.
6. Benchmarks: `bi benchmark-contribute mrn 2026W49 2026-11-30 2026-12-06`.

## Product clocks
`bi override mrn MAQUILLAGE --famille YEUX --days 75` (or the app's Product page, or `PUT /v1/products/usage-overrides`). Applies on the next run.

## Keys
`bi key-create mrn analyst --label "CRM team"` prints a key once. `--days 90` makes it expire. `bi key-list` shows ids, `bi key-revoke <id>` ends one. Platform admin: tenant `*`.

## Checks before sending an audience
- `to_contact` and `holdout` counts look plausible against last week.
- The holdout file is excluded in the CRM.
- The as-of date is the latest till date, and `bi check` shows no gap you did not expect. A missing period makes customers look absent.
- The list is from the latest run. An old list includes people who have bought since.
