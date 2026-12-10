# AURELIAN storefront

Use Node 24 and npm. Install with `npm ci`, run `npm run dev`, and open http://localhost:3000. For a production preview use `npm run build` followed by `npm start`. Use separate local and staging credentials. Keep .env.local outside Git.

## Catalog and size guides

Set CONTENTFUL_SPACE_ID and CONTENTFUL_ACCESS_TOKEN for read-only delivery access. CONTENTFUL_ENVIRONMENT defaults to master. Set SITE_URL to the canonical store origin. Configure CONTENTFUL_REVALIDATE_SECRET for the publishing webhook and send its value in the x-revalidate-secret header to POST /api/revalidate. The catalog also expires after 60 seconds.

Five stable collection routes map the existing category strings. Only the two children's categories are enabled for sale under the current assortment policy. Change that policy in src/lib/catalog.mjs when adult inventory is confirmed. Variants retain raw age keys. The two age charts in src/lib/size-guide.mjs contain approximate garment measurements in inches.

## Staging order setup

1. Provision a dedicated Supabase PostgreSQL staging project with its Data API enabled. Apply database/orders.sql once using a privileged migration role. Back up production before a subsequent production rollout.
2. Populate aurelian_inventory with audited opening quantities keyed by the Contentful entry ID and exact variant key. A missing inventory row means unavailable. The database stores remaining units. Confirmed replenishment updates belong in the database. Catalog availability is capped by the CMS quantity.
3. Configure ORDER_DB_URL and ORDER_DB_SERVICE_KEY **server-side only**. Restrict ownership and staff access because order payloads include delivery details. Checkout returns 503 until both settings exist.
4. Use a staging Telegram bot and chat for TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID. Notifications follow the database commit. Reconcile notification failures against saved orders. Automated notification retries are not configured.
5. Keep NEXT_PUBLIC_ENABLE_TRACKING unset or false for local testing. To enable tracking in the target build, configure META_PIXEL_ID, META_ACCESS_TOKEN and an account-supported META_GRAPH_VERSION. Confirm consent requirements and test with separate staging datasets before enabling production collection.
6. Test repeated submissions, depleted inventory, notification failure, and database recovery before accepting live orders. Configure Vercel firewall rate limits in addition to per-instance request limits.

## Verification

Run npm run lint, npm run typecheck and npm test. The database tests use an isolated in-memory PostgreSQL runtime. For browser tests, start a local production preview on port 3179 or set PREVIEW_URL to another loopback origin, then run npm run test:responsive with Chrome installed. Browser tests block external analytics and do not place orders.
