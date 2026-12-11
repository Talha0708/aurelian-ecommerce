import test from "node:test";
import assert from "node:assert/strict";
import { productFromEntry } from "../src/lib/catalog.mjs";
import { quote } from "../src/lib/order.mjs";
const entry = {
  sys: { id: "p1" },
  fields: {
    slug: "party",
    title: "Party Set",
    category: "Kids Party Dress",
    regularPrice: 1700,
    salePrice: 850,
    stockInfo: { "9 Yrs": 0, "1 Yrs": 2, default: 100 },
  },
};
const p = productFromEntry(entry);
const body = {
  name: "Example customer",
  phone: "01700000000",
  address: "Example staging address",
  district: "Dhaka",
  thana: "Dhanmondi",
  zone: "dhaka",
  lines: [{ slug: "party", size: "1 Yrs", quantity: 2 }],
};
test("age order, variant stock and adult availability", () => {
  assert.deepEqual(p.sizes, ["1 Yrs", "9 Yrs"]);
  assert.equal(p.variants.default, undefined);
  assert.equal(
    productFromEntry({
      ...entry,
      fields: { ...entry.fields, category: "Watch" },
    }).available,
    false,
  );
});
test("expired sales and authoritative COD totals", () => {
  assert.equal(
    productFromEntry({
      ...entry,
      fields: { ...entry.fields, offerEndsAt: "2020-01-01" },
    }).price,
    1700,
  );
  assert.equal(quote({ ...body, total: 1, price: 1 }, [p]).total, 1780);
  assert.equal(quote({ ...body, zone: "outside" }, [p]).total, 1830);
});
test("reject invalid contacts, variants, quantities and duplicate lines", () => {
  for (const override of [
    { phone: "123" },
    { address: "" },
    { district: " " },
    { thana: "" },
    { zone: "elsewhere" },
    { lines: [] },
    { lines: [...body.lines, ...body.lines] },
    ...[0, -1, 3, 1.2].map((quantity) => ({
      lines: [{ ...body.lines[0], quantity }],
    })),
    { lines: [{ ...body.lines[0], size: "9 Yrs" }] },
  ])
    assert.throws(() => quote({ ...body, ...override }, [p]));
});
import { createCheckout } from "../src/lib/checkout.mjs";
import { deliverOrder } from "../src/lib/telegram-order.mjs";
import { permit } from "../src/lib/requests.js";

function mockCheckout({
  product = p,
  telegram,
  trackingFails = false,
  token = "mock",
  limiter = () => true,
} = {}) {
  const messages = [],
    events = [];
  const handler = createCheckout({
    permit: limiter,
    freshProducts: async () => [product],
    deliver: (order, reference) =>
      deliverOrder(order, reference, {
        token,
        chatId: "test-chat",
        siteUrl: "https://example.test",
        fetcher: async (url, { body: form }) => {
          messages.push({ url, form });
          return telegram
            ? telegram()
            : Response.json({ ok: true, result: { message_id: 123 } });
        },
      }),
    trackPurchase: async (...args) => {
      events.push(args);
      if (trackingFails) throw Error("Mock Meta outage");
    },
  });
  const key = crypto.randomUUID();
  const post = async (overrides = {}, requestKey = key) =>
    handler(
      new Request("https://example.test/api/order", {
        method: "POST",
        headers: { "idempotency-key": requestKey },
        body: JSON.stringify({ ...body, expectedTotal: 1780, ...overrides }),
      }),
    );
  return { post, messages, events };
}
test("Telegram accepts complete server-priced COD receipt; concurrent and later replay share one purchase", async () => {
  const { post, events, messages } = mockCheckout({ trackingFails: true });
  const payload = { note: "Ring bell", price: 1, total: 1 };
  const responses = await Promise.all([post(payload), post(payload)]);
  assert.deepEqual(
    responses.map((r) => r.status),
    [200, 200],
  );
  const receipt = await responses[0].json();
  assert.equal(receipt.total, 1780);
  assert.deepEqual(await responses[1].json(), receipt);
  assert.deepEqual(await (await post(payload)).json(), receipt);
  assert.equal((await post({ note: "Different address" })).status, 409);
  assert.equal(messages.length, 1);
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].slice(0, 4), [
    "Purchase",
    receipt.reference,
    1780,
    ["party"],
  ]);
  const form = messages[0].form;
  assert.equal(form.get("chat_id"), "test-chat");
  for (const text of [
    "AURELIAN",
    receipt.reference,
    "Bangladesh time",
    body.name,
    body.phone,
    body.address,
    body.district,
    body.thana,
    "Party Set",
    "https://example.test/product/party",
    "1 Yrs",
    "Quantity: 2",
    "Unit price: BDT 850",
    "Subtotal: BDT 1700",
    "Delivery charge: BDT 80",
    "Total payable: BDT 1780",
    "Ring bell",
    "Cash on Delivery",
  ])
    assert.ok(form.get("text").includes(text), text);
});
test("invalid CMS pricing, depleted size and stale browser total fail before delivery", async () => {
  for (const [product, payload, status] of [
    [{ ...p, variants: { "1 Yrs": 0 } }, {}, 422],
    [{ ...p, price: 0 }, {}, 422],
    [{ ...p, price: 850.25 }, {}, 422],
    [p, { expectedTotal: 1 }, 409],
  ]) {
    const { post, messages, events } = mockCheckout({ product });
    assert.equal((await post(payload)).status, status);
    assert.equal(messages.length + events.length, 0);
  }
});
test("missing Telegram credentials and explicit Telegram rejection cannot confirm or track", async () => {
  for (const options of [
    { token: "" },
    { telegram: () => Response.json({ ok: false }, { status: 403 }) },
  ]) {
    const { post, events } = mockCheckout(options);
    assert.equal((await post()).status, options.token === "" ? 503 : 502);
    assert.equal(events.length, 0);
  }
});
test("ambiguous transport or acknowledgement is never blindly retried", async () => {
  for (const telegram of [
    () => {
      throw Error("timeout");
    },
    () => Response.json({ ok: true, result: {} }),
    () => new Response("Bad gateway", { status: 502 }),
  ]) {
    const { post, events, messages } = mockCheckout({ telegram });
    const first = await post();
    assert.equal(first.status, 502);
    const data = await first.json();
    assert.equal(data.uncertain, true);
    assert.deepEqual(await (await post()).json(), data);
    assert.equal(messages.length, 1);
    assert.equal(events.length, 0);
  }
});
test("long order arrives as one complete document", async () => {
  const { post, messages } = mockCheckout({
    product: { ...p, title: "x".repeat(4100) },
  });
  assert.equal((await post()).status, 200);
  assert.equal(messages.length, 1);
  assert.ok(messages[0].url.endsWith("/sendDocument"));
  assert.match(
    await messages[0].form.get("document").text(),
    /Cash on Delivery/,
  );
});
test("per-instance delivery limit blocks sixth new attempt", async () => {
  const { post, messages } = mockCheckout({ limiter: permit });
  for (let i = 0; i < 5; i++)
    assert.equal((await post({}, crypto.randomUUID())).status, 200);
  assert.equal((await post({}, crypto.randomUUID())).status, 429);
  assert.equal(messages.length, 5);
});

test("all nine canonical ages, normalization, aggregated stock and authoritative multi-item totals", () => {
  const stock = Object.fromEntries(
    Array.from({ length: 9 }, (_, i) => [i + 1 + " Yrs", 20]),
  );
  const product = productFromEntry({
    ...entry,
    fields: { ...entry.fields, stockInfo: stock, salePrice: 950 },
  });
  const lines = Object.keys(stock).map((size) => ({
    slug: p.slug,
    size,
    quantity: 1,
  }));
  for (const phone of [
    "01700000000",
    "+880 1700-000000",
    "8801700000000",
    "০১৭০০০০০০০০",
  ]) {
    const order = quote({ ...body, phone, lines }, [product]);
    assert.equal(order.items.length, 9);
    assert.equal(order.phone, "01700000000");
    assert.equal(order.total, 8630);
  }
  const repeated = [
    { ...lines[0], size: "১ বছর", quantity: 10 },
    { ...lines[0], quantity: 10 },
  ];
  assert.equal(
    quote({ ...body, lines: repeated }, [product]).items[0].quantity,
    20,
  );
  assert.throws(
    () => quote({ ...body, lines: [...repeated, lines[0]] }, [product]),
    /পর্যাপ্ত স্টক/,
  );
  for (const override of [
    { district: "যশোর", thana: "সাভার", zone: "outside" },
    { district: "ঢাকা", thana: "সাভার", zone: "dhaka" },
    { name: "11" },
    { name: " " },
    { zone: "invalid" },
  ])
    assert.throws(() => quote({ ...body, ...override }, [product]));
  assert.equal(
    quote({ ...body, thana: "সাভার", zone: "outside" }, [product]).shipping,
    130,
  );
});
test("empty or zero child variants never fall back to default stock", () => {
  for (const stockInfo of [{ default: 100 }, { "1 Yrs": 0, default: 100 }])
    assert.equal(
      productFromEntry({ ...entry, fields: { ...entry.fields, stockInfo } })
        .available,
      false,
    );
});
test("catalog outage blocks Telegram and analytics", async () => {
  const handler = createCheckout({
    permit: () => true,
    freshProducts: async () => {
      throw Error("offline");
    },
    deliver: assert.fail,
    trackPurchase: assert.fail,
  });
  const res = await handler(
    new Request("https://example.test/api/order", {
      method: "POST",
      headers: { "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify(body),
    }),
  );
  assert.equal(res.status, 503);
});

test("origin check accepts only the corresponding loopback Host and port", () => {
  const attempt = (origin, host) => permit(new Request("http://localhost:3198/api/order", {headers:{origin,host}}), 20, 60000, "origin-test");
  assert.equal(attempt("http://127.0.0.1:3198","127.0.0.1:3198"),true);
  assert.equal(attempt("http://127.0.0.1:3199","127.0.0.1:3199"),false);
  assert.equal(attempt("http://127.0.0.1:3198","other.example"),false);
  assert.equal(attempt("https://other.example","other.example"),false);
});
