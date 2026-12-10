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
