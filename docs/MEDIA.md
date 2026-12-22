# Media data without paid connectors

`bi media-import <tenant> FILE... [--platform meta|google_ads|ga4]` loads exports into `ops.media_daily`
(day x platform x campaign: spend, impressions, clicks, conversions, revenue, sessions). The platform is detected from the
headers; English or French, CSV or Excel, title rows, GA4 `#` comment lines and totals rows are handled.
Re-importing a day replaces it, so overlapping exports are safe. Always export **daily**: rows without a day are rejected.

| Platform | Where | Breakdown | Columns |
|---|---|---|---|
| Meta Ads | Ads Manager → Campaigns tab → date range → Breakdown → By time → **Day** → Reports → Export table data (.csv or .xlsx) | Campaign x Day | Campaign name, Day, Amount spent, Impressions, Link clicks, Purchases, Purchases conversion value |
| Google Ads | Campaigns → date range → Segment → Time → **Day** → Download (CSV or Excel) | Campaign x Day | Campaign, Day, Currency code, Cost, Impr., Clicks, Conversions, Conv. value |
| GA4 | Reports → Acquisition → Traffic acquisition → date range → add dimension **Date** (secondary) → Share → Download CSV. Or Explore → Free form, rows Date + Session campaign, values Sessions, Key events, Total revenue | Day x source/medium (or campaign) | Date, Session source / medium or Session campaign, Sessions, Key events, Total revenue |

Free API route later (same table): Meta Marketing API with a system-user token (Business Manager), Google Ads API with a
developer token (basic access is free), GA4 Data API with a service account or the free GA4 → BigQuery export.

## Meta Ads through Meta's official connector

The connector (`https://mcp.facebook.com/ads`) is free and signs in with a Facebook login that can see the ad account.
**Use it to read only.** It also offers tools that create, change or switch on ads: never call them for this job.

Save each `ads_get_ad_entities` reply as JSON in one folder, for one ad account and one date range:

| File | Query |
|---|---|
| `campaign_daily.json` | level campaign, `time_increment` 1, breakdown `publisher_platform` (without a breakdown the daily reply can hold one campaign only) |
| `account_daily.json` | level account, `time_increment` 1 |
| `ads.json`, `adsets.json` | whole period |
| `placements.json` | campaign by month, breakdowns `publisher_platform`, `platform_position` |
| `demographics.json` | campaign by month, breakdowns `age`, `gender` |
| `ga4_ads.json` | GA4 through Supermetrics: date, session campaign name, session manual ad content, sessions, transactions, purchase revenue |
| `ga4_site.json` | GA4: date, channel group, sessions, transactions, purchase revenue |
| `config.json` | account, currency, dates, readable campaign names, monthly reach, and the launches to check at the tills |

Metrics: amount spent, impressions, link clicks, landing page views, add to cart, purchases, purchase value.
Then `bi meta-snapshot TENANT FOLDER --out web/data/ads.json` writes the Meta Ads page's data. `--save` also fills
`ops.media_daily`. The command stops if the ads, ad sets, placements or ages do not add up to the campaigns within 1%.

How to read it:

* **Meta's sales are a claim.** They follow each campaign's attribution setting. GA4 is last click. Neither proves an effect.
* **Tracking outage** (`blind`): days with spend and no purchase in Meta while the site had orders.
* **Till check** (`launches`): sales of the launched products during the ads, less their sales before, raised by the growth
  of all till sales. Set `till_to` to the last day the tills cover.
* **Placements and ages** are kept apart for promotions and launches. Mixed together they mislead, because a launch's
  weak result falls on the placements and ages it was aimed at.
