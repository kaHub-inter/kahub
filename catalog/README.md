# KaHub Admin – first marketplace milestone

This is an opt-in owner-only catalog, not a new checkout. Existing static items and order APIs remain untouched. New catalog items can be drafted, edited, preview-published or hidden without a code change. Preview prices are indicative, **not chargeable**. Only public demo URLs belong here; no paid full app URL or private data should be inserted. No ZIP hosting, creator registration, payment/payout or new paid app gating is included.

## Deploy safely
1. Apply catalog/schema.sql to the isolated kahub_orders_test database. Repeat safely; the migration is additive.
2. In a testing deployment set KAHUB_ORDERS_MODE=developing, KAHUB_TEST_DATABASE_URL (existing isolated DB), KAHUB_ADMIN_LINE_SUB (verified owner), KAHUB_CATALOG_ENABLED=true. Optionally configure KAHUB_CATALOG_TEST_ORIGIN for the exact test HTTPS origin. Keep separate prod credentials. Configure the developing LIFF endpoint and redirect to accept the chosen test domain and /admin/ route. Never expose secrets in Git.
3. Open /admin/?kabiz=developing and authenticate with the owner. Create draft using a harmless demo URL. Confirm it stays hidden, publish preview, check /?kabiz=developing, change price, hide, and verify the original storefront still works. A non-owner must be denied. No actual money.
4. When ready, apply schema to production and enable the feature only after verification. Production admin /admin/ uses the published LINE channel, existing owner identity, and exact production origin. If disabled or unavailable, existing storefront falls back to existing catalog.

## Next milestone
Generalize order records and pricing to immutable amount snapshots, payment verification, protected app delivery, and entitlements. Integrate approved Beam account only after its capabilities are verified. Seller table and seller_id support future assignment but Creator access is intentionally disabled. Future creator onboarding, review policy, payout/reconciliation and seller-scoped authorization require separate implementation. Legacy paid catalog stays static until the checkout migration. No customer health or financial app data is stored.

Local integration test: npm ci, then node catalog/selftest.mjs. Test database uses PGlite, not Neon.
