# Google Analytics 4 through Supermetrics

No Google Cloud project, service account or BigQuery export is needed: the retailer connects GA4 once in
Supermetrics (hub.supermetrics.com, data source **Google Analytics 4**, id `GAWA`), and Claude's Supermetrics connector
reads it with the same login.

## Two routes, one snapshot

| Route | Who runs it | What it fills |
|---|---|---|
| Live, in the app | Any viewer whose claude.ai account has the Supermetrics connector. The Website page's **Refresh from GA4** button calls `data_query` (and `get_async_query_results` while a query is pending). | Daily sessions, add-to-carts, orders and revenue this season against the same weekdays last year, and the channel table. |
| Batch | An operator, or Claude with the Supermetrics MCP: run `bi ga4-plan FROM TO`, run each query, save each reply as `<section>.json` (or `.txt`) in a folder, then `bi ga4-snapshot FOLDER FROM TO --property ID --name NAME --insider web/data/media.json`. | `web/data/web.json`: monthly totals, daily TY/LY, channels, device x visitor, cities, brand demand, CRM campaigns. |

`--channel-field` takes the retailer's own GA4 custom channel group (for Marionnaud: `c_sessioncustomchannelgroup_7817555240`,
"MFR Gpe Canaux - Macro"; list them with Supermetrics `field_discovery`). `--crm-source` limits the campaign query to the
CRM tool's utm_source (Insider tags it `ISD`).

## What the page shows

* Online revenue, sessions, orders, conversion and average order, TY vs same weekday LY, with the daily chart.
* Which channels explain the gap (revenue, sessions and conversion by channel).
* Brand demand: product views, units and online revenue by brand (spellings merged: `Lancôme` = `LANCÔME`),
  with "looked at, not bought" (views high, revenue per 1,000 views below the median) as a store and CRM push list.
* CRM: GA4 last-click revenue next to Insider's own attribution for the same campaign name, and old campaign links
  still bringing traffic (a `YYMM_` code two or more months before the window).
* Device x new/returning, cities and monthly totals.

## Caveats found on the first property

* `checkouts` (begin_checkout) changed in 2026, so checkout funnels are not comparable year on year; use add-to-cart and orders.
* `itemBrand` is logged under two spellings for several brands; the snapshot merges them, which only works when both
  spellings are inside the returned rows (ask for enough rows).
* GA4 leaves out rows where every metric is 0, and Supermetrics may answer from a cache for a few minutes.

## Data protection

Only aggregates leave GA4; no user or client ids are requested. `web/data/` is git-ignored: never commit a snapshot.
