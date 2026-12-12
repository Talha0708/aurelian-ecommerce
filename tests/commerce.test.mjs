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
  assert.equal(
    quote({ ...body, district: "Comilla", zone: "outside" }, [p]).total,
    1830,
  );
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
import { createCheckoutLimiter } from "../src/lib/checkout-limits.mjs";

function mockCheckout({
  product = p,
  telegram,
  trackingFails = false,
  token = "mock",
  limiter = createCheckoutLimiter({ vercel: true }),
} = {}) {
  const messages = [],
    events = [];
  const handler = createCheckout({
    checkLimit: limiter,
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
  const post = async (overrides = {}, requestKey = key, headers = {}) =>
    handler(
      new Request("https://example.test/api/order", {
        method: "POST",
        headers: {
          "idempotency-key": requestKey,
          "x-vercel-forwarded-for": "192.0.2.1",
          ...headers,
        },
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
  const { post, messages, events } = mockCheckout();
  for (let i = 0; i < 5; i++)
    assert.equal((await post({}, crypto.randomUUID())).status, 200);
  const denied = await post({}, crypto.randomUUID());
  assert.equal(denied.status, 429);
  assert.equal((await denied.json()).code, "delivery_legacy_network_limit");
  assert.equal(events.length, 5);
  assert.equal(messages.length, 5);
});

test("100 simultaneous buyers on one IP can re-quote and order independently", async () => {
  let time = 1000;
  const { post, messages, events } = mockCheckout({
    limiter: createCheckoutLimiter({ vercel: true, now: () => time }),
  });
  const buyers = Array.from({ length: 100 }, (_, i) => ({
    payload: { phone: "017" + String(i).padStart(8, "0") },
    key: crypto.randomUUID(),
    headers: { "x-checkout-session": crypto.randomUUID() },
  }));
  const quotes = await Promise.all(
    buyers.map((b) =>
      post({ ...b.payload, expectedTotal: 1 }, b.key, b.headers),
    ),
  );
  assert.ok(quotes.every((r) => r.status === 409));
  const orders = await Promise.all(
    buyers.map((b) => post(b.payload, b.key, b.headers)),
  );
  assert.ok(orders.every((r) => r.status === 200));
  const receipts = await Promise.all(orders.map((r) => r.json()));
  assert.equal(new Set(receipts.map((r) => r.reference)).size, 100);
  const next = () =>
    post({ phone: "01900000000" }, crypto.randomUUID(), {
      "x-checkout-session": crypto.randomUUID(),
    });
  let denied = await next();
  assert.equal(denied.status, 429);
  assert.equal(denied.headers.get("retry-after"), "60");
  assert.equal((await denied.json()).code, "request_network_limit");
  time += 60000;
  denied = await next();
  assert.equal(denied.status, 429);
  assert.equal(denied.headers.get("retry-after"), "540");
  assert.equal((await denied.json()).code, "delivery_network_limit");
  assert.equal(messages.length, 100);
  assert.equal(events.length, 100);
  const other = await post({ phone: "01900000001" }, crypto.randomUUID(), {
    "x-checkout-session": crypto.randomUUID(),
    "x-vercel-forwarded-for": "192.0.2.2",
  });
  assert.equal(other.status, 200);
  const replay = await post(
    buyers[0].payload,
    buyers[0].key,
    buyers[0].headers,
  );
  assert.deepEqual(await replay.json(), receipts[0]);
  assert.equal(messages.length, 101);
  time += 540000;
  assert.equal((await next()).status, 200);
});

test("personal limits survive phone formatting, session changes, and shared networks", async () => {
  let time = 0;
  const { post, messages, events } = mockCheckout({
    limiter: createCheckoutLimiter({ vercel: true, now: () => time }),
  });
  const headers = { "x-checkout-session": crypto.randomUUID() };
  const send = (payload = {}, h = headers) =>
    post(payload, crypto.randomUUID(), h);
  for (let i = 0; i < 5; i++) assert.equal((await send()).status, 200);
  time = 1234;
  const session = await send({ phone: "01900000000" });
  assert.equal(session.status, 429);
  assert.equal(session.headers.get("retry-after"), "599");
  assert.equal((await session.json()).code, "delivery_session_limit");
  const phone = await send(
    { phone: "+880 1700-000000" },
    {
      "x-checkout-session": crypto.randomUUID(),
      "x-vercel-forwarded-for": "192.0.2.2",
    },
  );
  assert.equal((await phone.json()).code, "delivery_phone_limit");
  for (let i = 0; i < 14; i++)
    assert.equal((await send({ phone: "invalid" })).status, 422);
  const burst = await send();
  assert.equal(burst.status, 429);
  assert.equal((await burst.json()).code, "request_session_limit");
  assert.equal(burst.headers.get("retry-after"), "59");
  assert.equal(messages.length, 5);
  assert.equal(events.length, 5);
  time = 600000;
  assert.equal((await send()).status, 200);
});

test("origin and missing or ambiguous proxy identity are distinct from throttling", async () => {
  const { post, events, messages } = mockCheckout();
  for (const [headers, status] of [
    [{ origin: "https://other.example" }, 403],
    [{ "x-vercel-forwarded-for": "", "x-forwarded-for": "192.0.2.99" }, 503],
    [{ "x-vercel-forwarded-for": "192.0.2.1, 192.0.2.2" }, 503],
    [{ "x-vercel-forwarded-for": "fe80::1%eth0" }, 503],
  ]) {
    const res = await post({}, crypto.randomUUID(), headers);
    assert.equal(res.status, status);
    assert.equal(res.headers.has("retry-after"), false);
  }
  assert.equal(events.length + messages.length, 0);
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
    { district: "ঢাকা", thana: "সাভার", zone: "dhaka" },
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
test("free-text COD receipts preserve entered addresses and use the server's delivery fee", async () => {
  for (const [district, thana, zone, review] of [
    ["ঢাকা", "ডেমরা", "dhaka", false],
    ["ডাকা", "ডেমড়া", "dhaka", true],
    ["DHAKA", "dEmRa", "dhaka", false],
    ["Daka", "Demora", "outside", true],
    ["চট্টগ্রাম", "চকবাজার", "outside", true],
    ["চিটাগাং", "New বাজার", "outside", true],
    ["Chittagong", "রোড 7", "outside", true],
    ["Chattogram", "Notun Para", "outside", true],
    ["কুমিল্লা", "অচেনা পাড়া", "outside", true],
    ["Comilla", "Purbo para", "outside", true],
    ["Cumilla", "Bus stand-2", "outside", true],
    ["Notun Jela", "Poschim Bazar", "dhaka", true],
    ["যশোর", "সাভার", "outside", true],
  ]) {
    const { post, messages, events } = mockCheckout();
    const customer = {
      name: "এ",
      district,
      thana,
      zone,
      address: "৭/B",
      note: "গেট ২, call me!",
      phone: "+৮৮০ ১৭০০-০০০০০০",
    };
    const fee = zone === "dhaka" ? 80 : 130;
    const result = await post({
      ...customer,
      shipping: 1,
      expectedTotal: 1700 + fee,
    });
    assert.equal(result.status, 200, district);
    const receipt = messages[0].form.get("text");
    for (const s of [
      customer.name,
      district,
      thana,
      customer.address,
      customer.note,
      "01700000000",
      "Delivery charge: BDT " + fee,
    ])
      assert.ok(receipt.includes(s));
    assert.equal(receipt.includes("ঠিকানা যাচাই"), review);
    assert.equal(events.length, 1);
  }
});

test("invalid free-text structure and definite zone mismatches fail before delivery", async () => {
  for (const [field, value] of [
    ["name", " "],
    ["phone", "০১২০০০০০০০০"],
    ["address", ""],
    ["district", " "],
    ["thana", null],
    ["district", "X".repeat(81)],
    ["name", "A\nB"],
    ["note", "a\u0000b"],
    ["zone", "outside"],
    ["zone", "free"],
  ]) {
    const { post, messages, events } = mockCheckout();
    const res = await post({ [field]: value });
    assert.equal(res.status, 422);
    assert.equal((await res.json()).field, field);
    assert.equal(messages.length + events.length, 0);
  }
});

test("catalog outage blocks Telegram and analytics", async () => {
  const handler = createCheckout({
    checkLimit: () => null,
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
  const attempt = (origin, host) =>
    permit(
      new Request("http://localhost:3198/api/order", {
        headers: { origin, host },
      }),
      20,
      60000,
      "origin-test",
    );
  assert.equal(attempt("http://127.0.0.1:3198", "127.0.0.1:3198"), true);
  assert.equal(attempt("http://127.0.0.1:3199", "127.0.0.1:3199"), false);
  assert.equal(attempt("http://127.0.0.1:3198", "other.example"), false);
  assert.equal(attempt("https://other.example", "other.example"), false);
});
