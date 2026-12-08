# Architecture

```
sources ──► ingest (validate, pseudonymise, log) ──► raw.*  ──► canonical.sql ──► core.*  ──► decisions.sql ──► core.recommendation
                                                                                                              │
                         web app / API (aggregates only) ◄────────────────────────────────────────────────────┤
                         exports: CRM audience, holdout, store lists, decision log ◄──────────────────────────┤
                         measure: test vs holdout on later tills ◄────────────────────────────────────────────┘
control.duckdb: API keys · audience requests · external knowledge base · benchmark contributions (aggregates only)
```

## Tenancy
- One DuckDB file per tenant: `$BI_DATA_DIR/<tenant>/warehouse.duckdb`. Tenants never share a database, so no query can mix their customers.
- One HMAC-SHA256 key per tenant: `$BI_KEY_DIR/<tenant>.key`. The same card gives different ids in different tenants.
- The API derives the tenant from the API key only. There is no tenant parameter to tamper with.
- The control database holds no customer-level data.

## Canonical model (per tenant)
| Table | Grain |
|---|---|
| `core.transaction_line` | till line, from every source format, with `line_type` (sale, discount, return, free) and `is_merch` |
| `core.transaction` | ticket: date, store, customer, gross, discount, returns, net |
| `core.store` | store code, channel (store / e-shop), first and last seen |
| `core.variant` | product variant (till id), brand, axe, family, parsed size, gift-set flag |
| `core.usage_rule`, `ops.usage_override`, `core.variant_usage` | days one unit lasts: rule from size, or override |
| `core.customer`, `core.identity_link` | resolved customer (pseudonymised card) and linked ids (CRM, web) |
| `core.recommendation` | one action per customer, reason, suggested product, score, test/holdout, ranks |

## Decision logic (defaults, per-tenant overridable in `params`)
1. Exclude customers who bought in the last `BACK_DAYS`, gone-away customers, and staff/pro cards (`STAFF_TICKETS`+ tickets).
2. **Christmas comeback**: bought in last season with ≥ `GIFT_SET_SHARE` in gift sets → suggest this season's best-selling set of their brand.
3. **Replenish**: a sized product whose clock ran out between `OVERDUE_MAX_DAYS` ago and `DUE_AHEAD_DAYS` ahead → suggest the same product.
4. **Win back**: lapsed or inactive in the CRM → suggest their brand's current best seller.
5. Priority = segment baseline return rate (observed this run) × last-season spend capped at `SPEND_CAP`.
6. Holdout: `md5(customer || campaign) % 100 < HOLDOUT_PCT`, stable across reruns.

## Benchmarks
Tenants that opt in contribute aggregate metrics per period (discount rate, basket, card share, e-shop share, category mix and
discount). A metric is published only when 3 or more retailers contributed, as median and quartiles, plus the caller's own value.

## Known limits
- Warehouse is DuckDB: fine for one retailer of Marionnaud's size on one machine (1M tickets build in about a minute). Move to BigQuery or Postgres when several large tenants run concurrently; the SQL is standard and ports with small changes.
- Product attributes come from till names until the PIM feed is connected.
