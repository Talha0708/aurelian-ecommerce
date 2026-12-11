import { permit } from "../../../lib/requests";
import { freshProducts } from "../../../lib/contentful";
import { createCheckout } from "../../../lib/checkout.mjs";
import { deliverOrder } from "../../../lib/telegram-order.mjs";
import { sendMeta } from "../../../lib/meta";

export const POST = createCheckout({
  permit,
  freshProducts,
  trackPurchase: sendMeta,
  deliver: (order, reference) =>
    deliverOrder(order, reference, {
      token: process.env.TELEGRAM_BOT_TOKEN,
      chatId: process.env.TELEGRAM_CHAT_ID,
      siteUrl: process.env.SITE_URL || "https://aurelian-ecommerce.vercel.app",
    }),
});
