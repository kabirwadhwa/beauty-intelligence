# Production plan

## Target setup (EU)
| Piece | Choice | Why |
|---|---|---|
| Code and CI | This GitHub repo, Actions | Tests on every push |
| API and jobs | Google Cloud Run (service + scheduled jobs), europe-west1 | Container, no servers to run, pay per use |
| Storage | Cloud Storage bucket per tenant (raw files, exports, DuckDB files) | Simple, encrypted, lifecycle rules for retention |
| Warehouse (later) | BigQuery, EU | When tenants grow or run concurrently; GA4 exports there for free |
| Secrets | Secret Manager | Tenant keys, API keys |
| Web app | Static hosting behind the API, or kept as the Claude app while in pilot | |
| Domain | e.g. app.<your-brand>.com | |
| Monitoring | Cloud Logging + uptime check on /health | |

## Needed from the owner
1. Google Cloud account with billing, EU region (or AWS/Azure equivalent).
2. A domain name.
3. Company / legal entity and the DPA template; Marionnaud's written approval on file.
4. Data: complete tills for 6 October to 30 November 2025 and 1 January to mid-March 2026 (those files hold only tickets with a promotion), and 2025 before 6 October; then a weekly drop (SFTP or shared folder).
5. Insider API credentials (user data upsert + export).
6. Marionnaud's Meta Ads, Google Ads and GA4 through direct API access, or manual exports as now.
7. Beauty PIM export with usage days per product.

## Before go-live checklist
- [ ] Reconcile one full week to the euro against Power BI.
- [ ] Penetration test of the API (keys, tenant isolation).
- [ ] Backups of tenant keys and data tested by restore.
- [ ] Retention jobs scheduled.
- [ ] First campaign with holdout measured.
