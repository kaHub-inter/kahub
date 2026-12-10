# Kahub MINI App private orders
Deployment is disabled unless DATABASE_URL, KAHUB_ORDERS_MODE, KAHUB_ORDERS_SECRET (48+ random characters), and KAHUB_ADMIN_LINE_SUB (owner's LINE subject in the Kahub provider) are securely configured in Vercel. Never put values in Git or in browser code.

1. Provision private Postgres for the project serving app.kahub.biz. Apply orders/schema.sql. Set KAHUB_TEST_DATABASE_URL to the dedicated empty kahub_orders_test database for the dry run and apply the schema there. Developing mode never reads DATABASE_URL. Leave the public order service disabled until testing passes.
2. Test /my-app/?kabiz=developing and the store-owner view /my-app/?kabiz=developing&view=owner from LIFF; the endpoint must allow the query and subpath. Only the configured LINE account can read the owner list or approve.
3. In testing no QR is displayed. Confirm pending is rejected, owner approval needs the bank reference and exact amount, duplicate references fail, and another account cannot read or claim the purchase. Check legacy checkout independently.
4. For release change to published mode with the intended private database. Deploy and test the public LIFF storefront with an approved end-to-end test. Set Rich Menu B only after those checks. No Google Cloud setup or public Apps Script required. Google Sheets is not connected as a live database.

My App grants ten minutes of access to one app per confirmed open. The server verifies the LINE account on each order action. Device-local app records and earlier legacy access codes are unchanged.
