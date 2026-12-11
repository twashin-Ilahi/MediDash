# MediDash Bangladesh

Next.js App Router, React, strict TypeScript and PostgreSQL. The patient, pharmacy and rider workspaces share an authenticated server-side order service. Currency is integer paisa. A private PostgreSQL schema stores stock, sessions, prescriptions, offers and receipts. HTTP-only session cookies identify users. Role selection in the demo switches between accounts in a private synthetic tenant. Live login resolves the role from the database.

## Run locally

Use Node 24, npm ci and npm run dev. Open http://localhost:3000. Choose Patient, add a medicine, enter a sample Dhanmondi address, check the quote and confirm. Switch workspaces using the header exit icon. The first rider can decline the offer and the alternate rider can accept from their inbox. Record pickup, then the exact amount collected. Return to Patient → My orders for the receipt. Use synthetic records only. A PGlite PostgreSQL database persists locally under .medidash. Run only one local server against that directory.

## Connected services

Apply all numbered migrations in supabase/migrations in order with a migration account to the Supabase PostgreSQL database (PostGIS in extensions). Keep desk outside PostgREST exposed schemas. Grant the application role schema usage, DML on the desk tables and sequence usage, with no schema ownership or public grants. Set DATABASE_URL to a TLS-verified connection, APP_ORIGIN to the exact HTTPS site origin, and configure Supabase Auth public URL/key, email verification and phone OTP provider. Account signup always creates a patient. Provision verified staff using their Supabase UUID as desk.actor.id, tenant live and the appropriate branch. Set a verified MultiPolygon service_area for each branch. Provision active, licensed branches and stock only after operational verification. Rider eligibility includes the home branch and explicit additional pickup grants in desk.rider_branch within the same tenant. Protect private database backups and storage; live prescriptions are scanned with clamdscan and stored in a private Supabase Storage bucket. Install and supervise clamd, supply a server-only SUPABASE_SERVICE_ROLE_KEY, and configure cleanup of orphaned uploads after transaction failures. Local demo documents use the private embedded database.

Enable Google Routes and Geocoding for the restricted server key and Maps JavaScript for the origin-restricted browser key. Configure a map ID. Set a random DISPATCH_WORKER_TOKEN of at least 32 characters in the server and worker secret stores and run node scripts/dispatch-worker.mjs as a supervised service. The worker handles offer expiry independently of rider polling. Rider inboxes also refresh every three seconds. Google route and geocoder errors block new live quotes. Demo routes use approximate distances and example prices.

For a reviewed JSON inventory upload, provide an array of objects with name, generic, maker, form, price (paisa), stock (sellable units) and rx (boolean). Publishing updates existing import prices and review flags without resetting reserved stock. The sample catalog includes a bounded historical extract from the [Bangladesh medicine dataset](https://www.kaggle.com/datasets/ahmedshahriarsakib/assorted-medicine-dataset-of-bangladesh), version 5, July 2022. Imported historical entries require review in the demo. They are never installed into live inventory.

## Verification

Run npm test, npm run typecheck, npm run lint and npm run build. To smoke test the optimized build locally, run MEDIDASH_LOCAL_DEMO=1 npm start -- --hostname 127.0.0.1 --port 3070. In another terminal run node scripts/verify-delivery.mjs and node scripts/verify-browser.mjs (requires Chrome). The demo flag is for an isolated local process. Live environments require managed PostgreSQL and HTTPS. Keep demo workloads separate.

## Operational status

The local implementation exercises catalog, custom orders, prescription attachments, pharmacist quotes, COD and receipts. Partner licenses, live stock and classification, maps billing, OTP delivery, live scanner and storage integration checks, credential lifecycle, independent security review, restore exercises, reliability/load testing, finance reconciliation and field measurements of actual delivery times require verification before handling patient orders. See PRODUCT_PLAN.md for the full release criteria. Production integrations still outstanding include a scheduled approved-directory scraper and expanded logistics and accounting beyond the COD workflows below.

The pharmacy catalog panel can also preview a fixed, partner-authorized source set in APPROVED_CATALOG_FEED_URL. It reads JSON, CSV or the first HTML table with normalized column names. Requests have size and time limits and reject redirects. Operators review and edit staged rows before publication. The source URL is configured by the deployment operator. Do not configure arbitrary user-supplied URLs. Scheduled crawling of third-party directories needs a separately authorized adapter.

## Live credentials and configuration

Provide access through your hosting and Supabase project roles, and enter secret values in the deployment secret store.

- Supabase project URL and anon/publishable key as NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
- TLS PostgreSQL connection string for the restricted runtime role as DATABASE_URL. For a transaction pooler, also supply TRACKING_DATABASE_URL using a direct or session-mode connection for LISTEN. Apply migrations 001–004 with a separate migration role.
- Supabase server-only service-role key as SUPABASE_SERVICE_ROLE_KEY for private prescription storage.
- Google Cloud browser Maps key, Map ID, and server Routes/Geocoding key as NEXT_PUBLIC_GOOGLE_MAPS_API_KEY, NEXT_PUBLIC_GOOGLE_MAP_ID and GOOGLE_MAPS_SERVER_API_KEY.
- Production HTTPS hostname as APP_ORIGIN and a generated secret shared by the app and dispatch worker as DISPATCH_WORKER_TOKEN.
- For live phone OTP, configure the chosen SMS provider credentials and sender in Supabase Auth. For email verification, configure SMTP host, port, user, password and verified sender there.
- Provision approved branch and staff records, explicit finance grants, and verified lot inventory. Install clamd and ensure SSE is supported by the host and reverse proxy. Run the dispatch worker.
- APPROVED_CATALOG_FEED_URL is optional. COD cash settlement uses signed voucher references and requires zero payment-provider keys.

The operations flow tracks the assigned rider through authenticated server-sent events with a freshness indicator. Recall freezes the selected stock record and posts notices to matched orders. Historical or manually quoted records can have incomplete lot attribution and need pharmacy review. Returns use the assigned rider and quarantine the returned stock. The current refund workflow records a cash refund for the full medicine subtotal after a delivered order, with the delivery fee retained. Finance records completed pharmacy cash payouts against unreconciled medicine proceeds and refund adjustments. Confirm that refund and payout policy with the business before launch.

Run node scripts/verify-operations-browser.mjs against the local demo for English and Bangla operations coverage.
