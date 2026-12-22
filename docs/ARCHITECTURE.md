# Architecture

```
sources ──► ingest (validate, pseudonymise, log) ──► raw.*  ──► canonical.sql ──► core.*  ──► decisions.sql ──► core.recommendation
                                                                                                              │
                         web app / API (aggregates only) ◄────────────────────────────────────────────────────┤
                         exports: CRM audience, holdout, store lists, decision log ◄──────────────────────────┤
                         measure: test vs holdout on later tills ◄────────────────────────────────────────────┘
control database (SQLite, WAL): API keys · audience requests · external knowledge base · benchmark contributions (aggregates only)
```

## Tenancy
- One DuckDB file per tenant: `$BI_DATA_DIR/<tenant>/warehouse.duckdb`. Tenants never share a database, so no query can mix their customers.
- One HMAC-SHA256 key per tenant: `$BI_KEY_DIR/<tenant>.key`. The same card gives different ids in different tenants.
- `serving.duckdb`, next to each warehouse, holds aggregates only. A run swaps it in whole, so the API keeps answering while the warehouse rebuilds and never opens customer rows.
- The API derives the tenant from the API key only. There is no tenant parameter to tamper with.
- The control database holds no customer-level data.

## Canonical model (per tenant)
| Table | Grain |
|---|---|
| `core.transaction_line` | till line, from every source format (where extracts overlap, the most complete copy of a ticket is kept), with `line_type` (sale, discount, return, free) and `is_merch` |
| `core.transaction` | ticket: date, store, customer, gross, discount, returns, net |
| `core.store` | store code, channel (store / e-shop), first and last seen |
| `core.variant` | product variant (till id), brand, axe, family, parsed size, gift-set flag |
| `core.usage_rule`, `ops.usage_override`, `core.variant_usage` | days one unit lasts: rule from size, or override |
| `core.customer`, `core.identity_link` | resolved customer (pseudonymised card) and linked ids (CRM, web) |
| `core.recommendation` | one action per customer, reason, suggested product, score, test/holdout, ranks |

## Decision logic (defaults, per-tenant overridable in `params`)
The engine reads the whole purchase history, not only the last season.
1. Leave out customers who bought in the last `BACK_DAYS`, gone-away customers, and staff or professional cards (`STAFF_TICKETS`+ tickets in their busiest quarter).
2. Give each remaining customer one action, the first that fits:
   - **Second visit**: one visit so far, at most `SECOND_VISIT_MAX_DAYS` ago.
   - **Replenish**: a sized product that runs out between `OVERDUE_MAX_DAYS` ago and `DUE_AHEAD_DAYS` ahead. The latest purchase in the same family resets the clock.
   - **Christmas comeback**: bought last season, not yet in this one.
   - **Win back**: nothing for `LAPSE_DAYS`.
3. Rank by expected sales over the next 30 days: the rate at which customers with the same recency, visits and channel bought in the last 30 days (small groups pulled to the average) × their usual ticket. `band` cuts the list at 10%, 25% and 50%.
4. `core.model_quality` keeps the check of that ranking on each run: base rate, AUC, and how much more often the top tenth bought.
5. Holdout: `md5(customer || campaign) % 100 < HOLDOUT_PCT`, stable across reruns.

The ranking says who is likely to buy, not who buys because of a message. Only the holdout answers that.

## Web app
`web/js/main.js` routes and loads one module per page from `web/js/views/`. `core.js` has the shared helpers, `charts.js` the chart forms, `data.js` typed access to the files `bi app-data` writes. Those files hold aggregates only. There is no build step and no framework.

## Benchmarks
Tenants that opt in contribute aggregate metrics per period (discount rate, basket, card share, e-shop share, category mix and
discount). A metric is published only when 3 or more retailers contributed, as median and quartiles, plus the caller's own value.

## Known limits
- Warehouse is DuckDB: fine for one retailer of Marionnaud's size on one machine (1M tickets build in about a minute). Move to BigQuery or Postgres when several large tenants run concurrently; the SQL is standard and ports with small changes.
- Product attributes come from till names until the PIM feed is connected.
