import { createHash, randomUUID } from "node:crypto";
import { quote } from "./order.mjs";

export function createCheckout({
  permit,
  freshProducts,
  deliver,
  trackPurchase,
}) {
  // Per warm process only. Store signatures and receipts, never customer details.
  const attempts = new Map();
  const fail = (status, error) => ({ status, body: { error } });
  async function submit(body, request) {
    let products;
    try {
      products = await freshProducts();
    } catch {
      return fail(503, "Catalog unavailable.");
    }
    let order;
    try {
      order = quote(body, products);
    } catch {
      return fail(422, "Invalid customer details, price or stock.");
    }
    if (order.total !== body.expectedTotal)
      return fail(409, "Order total has changed.");
    if (!permit(request, 5, 600000, "delivery"))
      return fail(429, "Too many checkout attempts.");
    const reference = "AUR-" + randomUUID();
    const outcome = await deliver(order, reference);
    if (outcome === "unknown")
      return {
        status: 502,
        body: {
          error: "Delivery unconfirmed. Contact support before reordering.",
          uncertain: true,
          reference,
        },
      };
    if (outcome !== "accepted")
      return fail(
        outcome === "unavailable" ? 503 : 502,
        "Order could not be delivered.",
      );
    const lines = order.items.map(({ slug, price, quantity }) => ({
      slug,
      price,
      quantity,
    }));
    try {
      await trackPurchase(
        "Purchase",
        reference,
        order.total,
        order.items.map((i) => i.slug),
        request,
        {
          path: "/checkout",
          phone: order.phone,
          contents: lines.map((i) => ({
            id: i.slug,
            quantity: i.quantity,
            item_price: i.price,
          })),
        },
      );
    } catch {
      /* Conversion delivery is independent of the receipt. */
    }
    return { status: 200, body: { reference, total: order.total, lines } };
  }
  return async function checkout(request) {
    const reply = ({ body, status }) =>
      Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
    if (!permit(request, 20))
      return reply(fail(429, "Please wait before trying again."));
    const key = request.headers.get("idempotency-key");
    if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(key || ""))
      return reply(fail(400, "Invalid checkout reference."));
    let raw, body;
    try {
      raw = await request.text();
      if (Buffer.byteLength(raw) > 16000)
        return reply(fail(413, "Order too large."));
      body = JSON.parse(raw);
    } catch {
      return reply(fail(400, "Invalid order."));
    }
    const signature = createHash("sha256").update(raw).digest("hex");
    for (const [k, entry] of attempts)
      if (entry.until <= Date.now()) attempts.delete(k);
    const previous = attempts.get(key);
    if (previous)
      return previous.signature === signature
        ? reply(await previous.result)
        : reply(fail(409, "Checkout reference already used."));
    if (attempts.size >= 10000) return reply(fail(429, "Checkout is busy."));
    const entry = { signature, until: Infinity };
    attempts.set(key, entry);
    entry.result = submit(body, request).catch(() =>
      fail(500, "Checkout unavailable."),
    );
    const result = await entry.result;
    if (result.status === 200 || result.body.uncertain)
      entry.until = Date.now() + 30 * 60000;
    else attempts.delete(key);
    return reply(result);
  };
}
