# AURELIAN storefront

Use Node 24 and npm. Install with `npm ci`, run `npm run dev`, and open http://localhost:3000. For a production preview use `npm run build` followed by `npm start`. Use separate local and staging credentials. Keep .env.local outside Git.

## Catalog and size guides

Set CONTENTFUL_SPACE_ID and CONTENTFUL_ACCESS_TOKEN for read-only delivery access. CONTENTFUL_ENVIRONMENT defaults to master. Set SITE_URL to the canonical store origin. Configure CONTENTFUL_REVALIDATE_SECRET for the publishing webhook and send its value in the x-revalidate-secret header to POST /api/revalidate. The catalog also expires after 60 seconds.

Five stable collection routes map the existing category strings. Only the two children's categories are enabled for sale under the current assortment policy. Change that policy in src/lib/catalog.mjs when adult inventory is confirmed. Variants retain raw age keys. The two age charts in src/lib/size-guide.mjs contain approximate garment measurements in inches.

## Telegram orders

Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID on the server. The bot needs permission to send messages and documents to the order chat. SITE_URL is the public origin used for product links. Checkout reads fresh published Contentful prices and size stock, calculates delivery on the server and confirms only after Telegram returns a message ID. Oversized receipts are sent as one text attachment.

An uncertain delivery requires a staff check in Telegram before resubmission. Rate limits and 30-minute duplicate protection are local to one warm server process. Restarts and other instances can accept duplicates. Stock is checked, never reserved or decremented. Staff must reconcile stock and orders manually. Telegram is the only order record.

Enable NEXT_PUBLIC_ENABLE_TRACKING at build time and configure META_PIXEL_ID and META_ACCESS_TOKEN for Meta tracking. The browser and server use the accepted order reference as the Purchase event ID.

## Verification

Run npm run lint, npm run typecheck and npm test. Checkout tests mock Contentful, Telegram and conversion delivery. For browser tests, start a local production preview on port 3179 or set PREVIEW_URL to another loopback origin, then run npm run test:responsive with Chrome installed. Browser tests block external analytics and do not place orders.
