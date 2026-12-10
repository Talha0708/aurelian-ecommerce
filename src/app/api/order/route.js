import { permit } from "../../../lib/requests";
import { freshProducts } from "../../../lib/contentful";
import { quote } from "../../../lib/order.mjs";
import { createHash } from "node:crypto";
import { sendMeta } from "../../../lib/meta";
export async function POST(request) {
  const respond = (error, status) => Response.json({ error }, { status });
  if (!permit(request, 20))
    return respond("Please wait before trying again.", 429);
  const key = request.headers.get("idempotency-key");
  if (!/^[a-f0-9-]{36}$/i.test(key || ""))
    return respond("Invalid checkout reference.", 400);
  if (!process.env.ORDER_DB_URL || !process.env.ORDER_DB_SERVICE_KEY)
    return respond(
      "Online order confirmation is temporarily unavailable. Please contact us on WhatsApp.",
      503,
    );
  try {
    const raw = await request.text();
    if (raw.length > 16000) return respond("Order too large.", 413);
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return respond("Invalid order.", 400);
    }
    const signature = createHash("sha256").update(raw).digest("hex");
    const headers = {
      apikey: process.env.ORDER_DB_SERVICE_KEY,
      Authorization: "Bearer " + process.env.ORDER_DB_SERVICE_KEY,
    };
    const lookup = new URL(
      "/rest/v1/aurelian_orders",
      process.env.ORDER_DB_URL,
    );
    lookup.searchParams.set("request_key", "eq." + key);
    lookup.searchParams.set(
      "select",
      "reference,payload->>signature,payload->total",
    );
    const previous = await fetch(lookup, { headers, cache: "no-store" });
    if (!previous.ok)
      return respond("Order lookup unavailable. Please retry.", 503);
    const [existing] = await previous.json();
    if (existing)
      return existing.signature === signature
        ? Response.json({
            reference: existing.reference,
            total: Number(existing.total),
          })
        : respond("Checkout reference belongs to another order.", 409);
    let order;
    const products = await freshProducts();
    try {
      order = { ...quote(body, products), signature };
    } catch {
      return respond(
        "Check your delivery information and item availability.",
        422,
      );
    }
    if (body.expectedTotal !== order.total)
      return respond(
        "The price has changed. Refresh your bag before ordering.",
        409,
      );
    const ip =
      request.headers.get("x-vercel-forwarded-for") ||
      request.headers.get("x-forwarded-for") ||
      "local";
    const res = await fetch(
      new URL("/rest/v1/rpc/accept_aurelian_order", process.env.ORDER_DB_URL),
      {
        method: "POST",
        cache: "no-store",
        headers: {
          apikey: process.env.ORDER_DB_SERVICE_KEY,
          Authorization: "Bearer " + process.env.ORDER_DB_SERVICE_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          request_key: key,
          payload: order,
          bucket: createHash("sha256").update(ip).digest("hex"),
        }),
      },
    );
    if (!res.ok)
      return respond(
        "Order could not be reserved. Check availability or try again later.",
        409,
      );
    const result = await res.json();
    if (result.created) {
      if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
        try {
          const notification = await fetch(
            "https://api.telegram.org/bot" +
              process.env.TELEGRAM_BOT_TOKEN +
              "/sendMessage",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chat_id: process.env.TELEGRAM_CHAT_ID,
                text: [
                  result.reference,
                  order.name,
                  order.phone,
                  order.address,
                  "Thana / Upazila: " + order.thana,
                  "District: " + order.district,
                  order.zone,
                  order.note,
                  ...order.items.map(
                    (i) => i.title + " · " + i.size + " × " + i.quantity,
                  ),
                  "COD ৳" + order.total,
                ].join("\n"),
              }),
              signal: AbortSignal.timeout(4000),
            },
          );
          if (!notification.ok)
            console.warn("Order notification pending", result.reference);
        } catch {
          console.warn("Order notification pending", result.reference);
        }
      }
      await sendMeta(
        "Purchase",
        result.reference,
        order.total,
        order.items.map((i) => i.slug),
        request,
      );
    }
    return Response.json({ reference: result.reference, total: order.total });
  } catch {
    return respond(
      "Order service unavailable. Retry using this checkout.",
      503,
    );
  }
}
