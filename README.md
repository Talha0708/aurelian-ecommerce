# AURELIAN storefront

Use Node 24 and npm. Install with `npm ci`, run `npm run dev`, and open http://localhost:3000. For a production preview use `npm run build` followed by `npm start`. Use separate local and staging credentials. Keep .env.local outside Git.

## Catalog and size guides

Set CONTENTFUL_SPACE_ID and CONTENTFUL_ACCESS_TOKEN for read-only delivery access. CONTENTFUL_ENVIRONMENT defaults to master. Set SITE_URL to the canonical store origin. Configure CONTENTFUL_REVALIDATE_SECRET for the publishing webhook and send its value in the x-revalidate-secret header to POST /api/revalidate. The catalog also expires after 60 seconds.

Five stable collection routes map the existing category strings. Only the two children's categories are enabled for sale under the current assortment policy. Change that policy in src/lib/catalog.mjs when adult inventory is confirmed. Variants retain raw age keys. The two age charts in src/lib/size-guide.mjs contain approximate garment measurements in inches.

## Telegram orders

Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID on the server. The bot needs permission to send messages and documents to the order chat. SITE_URL is the public origin used for product links. Checkout reads fresh published Contentful prices and size stock, calculates delivery on the server and confirms only after Telegram returns a message ID. Oversized receipts are sent as one text attachment.

An uncertain delivery requires a staff check in Telegram before resubmission. Rate limits and 30-minute duplicate protection are local to one warm server process. Restarts and other instances can accept duplicates. Stock is checked, never reserved or decremented. Staff must reconcile stock and orders manually. Telegram is the only order record.

Enable NEXT_PUBLIC_ENABLE_TRACKING at build time and configure the server-side META_ACCESS_TOKEN for Meta tracking. The browser and server use the accepted order reference as the Purchase event ID.

## Verification

Run npm run lint, npm run typecheck and npm test. Checkout tests mock Contentful, Telegram and conversion delivery. For browser tests, start a local production preview on port 3179 or set PREVIEW_URL to another loopback origin, then run npm run test:responsive with Chrome installed. Browser tests block external analytics and do not place orders.

### Meta measurement

Both channels use pixel 1518042049641368. Set NEXT_PUBLIC_ENABLE_TRACKING=true for the target build and supply META_ACCESS_TOKEN only in the server environment. SITE_URL should be the public storefront origin. Each non-purchase action sends a bounded analytics snapshot using the storefront product slug as the content ID. Check that the connected Meta catalog uses those same retailer IDs. Purchase uses the order amount and lines accepted by Telegram.

The privacy page lets a visitor grant or decline Meta measurement. Both routes honor the marketing cookie, Global Privacy Control and Do Not Track. Set NEXT_PUBLIC_META_REQUIRE_CONSENT=true at build time for opt-in-only measurement. Without opt-in-only mode, the site-wide tracking flag enables measurement unless the visitor opts out. Phone matching requires an explicit grant in either mode. Set the consent mode appropriate to the deployment.

On staging, set the server-only META_TEST_EVENT_CODE from Events Manager and use Test Events to open a product, add it to the bag and begin checkout. Inspect Browser and Server for the same event name and ID. Remove the code for normal measurement. The code labels CAPI traffic; it does not simulate orders or isolate real purchases. Use the mocked tests for Purchase verification without sending an order. Logs report only event name, HTTP status and numeric Graph error code.
