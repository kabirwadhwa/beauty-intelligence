# Insider connector

Writes each run's decisions onto Insider profiles as custom attributes, through the Unified Customer Database
"Upsert User Data" API. Nothing is sent to customers by this connector; the CRM team builds the campaign on a segment.

## Credentials (an Insider administrator creates them)
1. Partner name: Settings > InOne Settings > Account Settings (lower case, e.g. `marionnaudfrance`).
2. UCD API key: Settings > InOne Settings > Integration Settings > API Keys > Generate API Key > type **Unified Customer Database**.
   Authorise the platform's outbound IP addresses (or all IPs during the pilot). Copy the key: it is shown once.
   Upsert must be included in the Insider package; if the key is refused, ask the Insider account manager.
3. Hand-over: never in chat or email. Store it as a secret where the platform runs:
   - pilot (Claude cloud environment): Project settings > Cloud environment > gear > Network secrets for host
     `unification.useinsider.com`, header `X-REQUEST-TOKEN`; or an environment variable `INSIDER_API_TOKEN`.
   - production: the cloud secret manager, exposed to the job as `INSIDER_API_TOKEN`.
   `INSIDER_PARTNER_NAME` is not secret.

## Commands
```bash
bi insider-check                         # validates the key, changes nothing
bi insider-push mrn --dry-run            # counts users and requests, sends nothing
bi insider-push mrn --limit 100          # first live push on the top 100
bi insider-push mrn                      # whole run (about 570 requests for Marionnaud)
bi insider-push mrn --request <id>       # one audience requested in the app or API
```
Every push is logged in `ops.activation_log`.

## Attributes written
| Attribute | Example |
|---|---|
| bi_campaign | xmas26 |
| bi_group | test or holdout |
| bi_action | christmas_comeback, replenish, win_back |
| bi_reason | Bought DIOR gift sets last Christmas, not back yet |
| bi_product | suggested product name |
| bi_brand | DIOR |
| bi_store | home store code (0 if e-shop or closed) |
| bi_priority | ranking score |
| bi_as_of | 2026-12-07 |

## Segment to build in Insider
`bi_campaign = xmas26` AND `bi_group = test` (AND `bi_action = …` per message). Holdout customers carry
`bi_group = holdout` and are therefore excluded automatically. Use `bi_product` and `bi_reason` as dynamic content.

## Safety
`skip_hook = true` (no journey is triggered by the upsert), no events, no consent fields, 1,000 users and under 5 MB per request,
backoff on 429/5xx, immediate stop on 403.

## Campaign and journey results (read-only)

Writes and reads use different keys on purpose. The UCD key can change profiles, so it stays the only write key.
Results come from Insider's **Analytics** keys, which can only read reports.

| What | Insider key type (Generate API Key) | Env var / network secret | Host | Header |
|---|---|---|---|---|
| Email campaigns (v2 list + statistics) | Analytics → Campaign Analytics → Email | `INSIDER_ANALYTICS_EMAIL_KEY` | analytics.api.useinsider.com | `X-INS-AUTH-KEY` |
| SMS campaigns | Analytics → Campaign Analytics → SMS | `INSIDER_ANALYTICS_SMS_KEY` | sms.useinsider.com | `X-INS-AUTH-KEY` |
| Architect journeys, every channel incl. WhatsApp and push | Analytics → Campaign Analytics → Architect | `INSIDER_ANALYTICS_ARCHITECT_KEY` | architect-analytics.api.useinsider.com | `Authorization: Bearer <key>` |

Insider has no standalone WhatsApp analytics API; WhatsApp sent inside Architect journeys is reported per channel there.
Architect emails are not in the email API, so pull both.

```
bi insider-analytics --check                          # which keys work, changes nothing
bi insider-analytics mrn --from 2026-11-01 --to 2026-12-07 --dry-run
bi insider-analytics mrn --from 2026-11-01 --to 2026-12-07   # saves to ops.campaign_result
bi insider-analytics mrn --channels sms --sms-ids 123,456
```

Rows land in the tenant's `ops.campaign_result` (one row per campaign or journey x channel x period; re-running a period replaces it).
Limits: email 100 req/min, Architect 200 req/min (the client paces itself and backs off on 429). Architect ranges are split into 90-day windows.
Revenue: don't add Architect revenue to email/SMS revenue, and query one conversion goal at a time (default 0 = Purchase).
SMS needs campaign ids for now: Insider's SMS campaign-list endpoint is not wired in until it is verified against a real key.

## Without API keys: files both ways

Until the keys are authorised, the same flow runs on files.

**Out (audience → Insider).** `bi insider-csv mrn [--request ID]` writes one CSV per action to
`exports/mrn/insider/insider_segment_<action>_<as_of>.csv`, test group only (holdout left out, so it can never be contacted).
Columns: insider_id, customer_id, uuid, then the bi_* attributes. Upload each file in Insider as a static segment
(Audience → Segments → Create → Static Segment / CSV upload), mapping the identifier column your account uses
(Insider ID or customer ID; uuid is often blank). Build the journey on that segment.

**In (results → platform).** Export from the Insider panel, then `bi insider-import mrn FILE... --from YYYY-MM-DD --to YYYY-MM-DD [--channel email]`.
- Email: Messaging → Email → Analytics → pick dates → Export → Campaign Analytics (Excel, one row per campaign).
- Architect: open each journey → Analytics → export (journey x channel; covers WhatsApp, SMS, push inside journeys).
- SMS / WhatsApp standalone campaigns: their Analytics page export.
Excel or CSV, English or French headers, title rows above the table are fine; files with no extension are sniffed.
Rows land in `ops.campaign_result`, the same table the API pull fills, so nothing changes when the keys arrive.
Insider's own exports load as they come: email "campaign-comparison-report" (one row per send, A/B variants kept as id/v2), and the SMS and WhatsApp "Overall ... Analytics" workbooks (Campaign Metrics sheet). Each campaign is dated by its send date, so --from/--to are only needed for exports without one. First load 2026-12-14: 1,525 campaigns 2025-2026 (email 1,297, SMS 190, WhatsApp 38).
