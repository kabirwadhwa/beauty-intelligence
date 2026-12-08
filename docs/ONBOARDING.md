# Onboarding a retailer

1. Contract and DPA signed (the retailer is controller, the platform is processor). Agree the data list and retention.
2. Add the tenant to `config/tenants.yaml`: id, name, country, currency, e-shop store codes, benchmark opt-in, parameters.
3. Map their sources:
   - Tills: if not in the back-office format, add an adapter in `src/beautyintel/ingest/` that writes `raw.pbi_line`'s columns.
   - CRM: pass a column mapping to `ingest/crm.py` (customer id, CRM id, card, segment, preferred store).
   - Product: PIM feed or till designations; agree usage days per family.
4. Rehearse with `bi synthetic` in their format, then load a first real extract and reconcile totals with their own reporting (net sales by week and channel to the euro).
5. Create keys per role. Share the app.
6. First run with a holdout; measure after 4 weeks; agree the success metric before go-live.
