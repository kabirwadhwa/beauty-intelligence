# Security and GDPR

- **Roles**: each retailer is the data controller for its customers; the platform is a processor under a DPA. Sub-processors (hosting, Anthropic for the assistant, Supermetrics for GA4) are listed in the DPA.
- **Pseudonymisation on ingest**: card numbers are replaced with HMAC-SHA256(tenant key, card) before anything is stored. Clear card numbers are never written; a test scans every text column for card-like values.
- **Keys**: one per tenant, 600 permissions, never in the repo. In production they live in a secret manager. Losing a key means pseudonyms change: back it up.
- **Isolation**: one database file and one key per tenant; API tenant comes from the API key; platform keys cannot read tenant data.
- **API keys**: random 256-bit, stored as SHA-256 hashes, revocable by id, with optional expiry, role-based (viewer, analyst, admin), rate-limited.
- **Least data in the app**: the web app and API serve aggregates and product data only, from a separate file that holds no customer rows. Customer-level files leave only as exports, to the retailer.
- **Audience filters** are allow-listed and quoted; free text never reaches SQL. An unknown value is refused, never ignored.
- **External knowledge base**: stores observations (price, depth, dates, subject lines) with a source link, not copies of others' creative. Only platform admins write.
- **Benchmarks**: aggregates only, published with 3+ contributing retailers, opt-in.
- **Retention** (to agree per DPA): raw extracts 25 months, recommendations and decision logs 13 months, deletion requests handled by deleting the CRM row and rebuilding.
- **Marketing consent**: the CRM (Insider) applies channel consent when sending; ad audiences need ads consent before upload.
