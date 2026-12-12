import { createHash, randomUUID } from "node:crypto";
import { quote } from "./order.mjs";
import { checkoutBusy, createCheckoutLimiter } from "./checkout-limits.mjs";

export function createCheckout({
  checkLimit = createCheckoutLimiter(),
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
    } catch (error) {
      return {
        status: 422,
        body: {
          field: error.field || "lines",
          error: error.field ? error.message : "অর্ডারের তথ্য যাচাই করুন।",
        },
      };
    }
    if (order.total !== body.expectedTotal)
      return {
        status: 409,
        body: {
          error: "পণ্যের মূল্য পরিবর্তন হয়েছে। নতুন মোট দেখে আবার অর্ডার করুন।",
          prices: order.items.map(({ slug, size, price, stock }) => ({
            slug,
            size,
            price,
            stock,
          })),
        },
      };
    const blocked = checkLimit(request, order.phone);
    if (blocked) return blocked;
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
        "টেলিগ্রামে অর্ডার পাঠানো সম্ভব হয়নি।",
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
    const reply = ({ body, status, retryAfter }) =>
      Response.json(body, {
        status,
        headers: {
          "Cache-Control": "no-store",
          ...(retryAfter && { "Retry-After": String(retryAfter) }),
        },
      });
    const blocked = checkLimit(request);
    if (blocked) return reply(blocked);
    const key = request.headers.get("idempotency-key");
    if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(key || ""))
      return reply(fail(400, "Invalid checkout reference."));
    let raw, body;
    try {
      const reader = request.body?.getReader();
      if (!reader) return reply(fail(400, "Invalid order."));
      const chunks = [];
      let bytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 16000) {
          await reader.cancel();
          return reply(fail(413, "Order too large."));
        }
        chunks.push(value);
      }
      raw = Buffer.concat(chunks).toString("utf8");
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
    if (attempts.size >= 10000) return reply(checkoutBusy());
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
