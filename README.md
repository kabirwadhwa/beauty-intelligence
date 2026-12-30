# Beauty Intelligence

A multi-retailer beauty intelligence platform. Each retailer (tenant) loads its till, CRM and product data;
the platform resolves customers and products, decides who to contact with what, sends audiences to the CRM and
to store staff, and measures the lift against a holdout. A shared external knowledge base and anonymised
cross-retailer benchmarks sit on top.

| Layer | Status | Where |
|---|---|---|
| Purchase (till extracts) | Live: back-office CSV + daily xlsx (any size, over several sheets). Weeks extracted with promotion tickets only are compared like for like | `src/beautyintel/ingest/asw.py`, `pbi.py` |
| CRM | Live: customer CSV (Insider format, mappable). Insider push built, awaiting key | `ingest/crm.py`, `connectors/insider.py` |
| Product | Live from till designations; Beauty PIM feed to connect | `sql/canonical.sql` (`core.variant`) |
| Decisions | Second visit, Christmas comeback, replenish, win back; ranked by expected sales over the whole purchase history, 10% holdout | `sql/decisions.sql` |
| Activation | CRM audience CSV, holdout list, per-store staff lists, decision log | `pipeline.export` |
| Measurement | Test vs holdout buy rate, 95% interval, incremental revenue | `pipeline.measure` |
| Web analytics (GA4) | Live through Supermetrics: Website page refreshes in the app; batch snapshot via `bi ga4-snapshot` | `connectors/ga4_supermetrics.py`, `web/` |
| Paid media | Meta Ads and Google Ads exports into `ops.media_daily` | `connectors/media_files.py` |
| External intelligence | Shared knowledge base (platform admins write) | `kb.py` |
| Benchmarks | Cohort medians, published only with 3+ retailers | `benchmark.py` |
| Data checks | Missing days, partial weeks, weeks without last year, overlapping extracts | `quality.py` |
| API | Per-tenant keys and roles, rate limits; reads an aggregates-only file, never the warehouse | `api/app.py`, `serving.py` |
| Web app | Ask KOR (analyses, PowerPoint, Excel, new till files) a company map, and seven sections on one layout. Plain ES modules, no build step | `web/`, data from `bi app-data` |

## Quick start (synthetic data)
```bash
make install
cp config/tenants.example.yaml config/tenants.yaml   # then edit
export BI_HOME=./var
bi synthetic var/inbox/demo --customers 5000
# add a tenant 'demo' to config/tenants.yaml first
bi ingest-asw demo --detail "var/inbox/demo/Detail.csv" --rapport "var/inbox/demo/Rapport IT.csv" --batch demo
bi ingest-crm demo var/inbox/demo/customers.csv
bi run demo && bi export demo
bi app-data demo web/data                     # figures for the web app (git-ignored)
python3 -m http.server -d web 8000            # http://localhost:8000
bi key-create demo analyst --label "me"     # prints a key once
make api                                     # http://localhost:8080/docs
```
`make test` runs the suite on synthetic retailers; no real data is ever needed or committed.

## Docs
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): layers, data model, tenancy
- [docs/RUNBOOK.md](docs/RUNBOOK.md): weekly operations, adding data, fulfilling audience requests, measuring
- [docs/ONBOARDING.md](docs/ONBOARDING.md): adding a new retailer
- [docs/SECURITY.md](docs/SECURITY.md): GDPR roles, pseudonymisation, keys, retention
- [docs/PRODUCTION.md](docs/PRODUCTION.md): hosting plan and what is still needed
- [docs/INSIDER.md](docs/INSIDER.md): Insider connector, credentials and segment set-up
- [docs/MEDIA.md](docs/MEDIA.md): Meta Ads, Google Ads and GA4 exports without paid connectors
- [docs/GA4.md](docs/GA4.md): Google Analytics 4 through Supermetrics, live in the app and as a snapshot
