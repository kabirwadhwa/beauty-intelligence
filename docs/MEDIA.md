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
