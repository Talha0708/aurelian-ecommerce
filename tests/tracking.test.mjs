import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { track, trackAcceptedPurchase } from "../src/lib/events.js";
import { POST } from "../src/app/api/capi/route.js";
import { sendMeta } from "../src/lib/meta.js";

const origin = "https://shop.example";
const item = { slug: "royal-panjabi", price: 950, quantity: 1 };
const cookies =
  "_fbp=fb.1.1700000000000.42; _fbc=fb.1.1700000000000.click; aurelian_marketing=granted";
const req = (body, headers = {}) =>
  new Request(origin + "/api/capi", {
    method: "POST",
    headers: { cookie: cookies, "user-agent": "test browser", ...headers },
    body: JSON.stringify(body),
  });
function setup(t) {
  process.env.NEXT_PUBLIC_ENABLE_TRACKING = "true";
  process.env.META_ACCESS_TOKEN = "mock-only";
  process.env.META_TEST_EVENT_CODE = "TEST-MOCK";
  process.env.SITE_URL = origin;
  const pixel = [],
    graph = [],
    pending = [],
    storage = new Map();
  const globals = {
    window: { fbq: (...args) => pixel.push(args) },
    document: { cookie: cookies },
    location: new URL(origin + "/product/royal-panjabi"),
    sessionStorage: {
      getItem: (k) => storage.get(k) || null,
      setItem: (k, v) => storage.set(k, v),
    },
  };
  for (const [key, val] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value: val,
    });
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
    });
  }
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url === "/api/capi") {
      assert.equal(opts.keepalive, true);
      const task = POST(req(JSON.parse(opts.body)));
      pending.push(task);
      return task;
    }
    assert.match(url, /graph\.facebook\.com\/[^/]+\/1518042049641368\/events$/);
    graph.push(JSON.parse(opts.body));
    return Response.json({ events_received: 1 });
  });
  return { pixel, graph, pending };
}
test("paired browsing and shopping actions, real navigations, repeated clicks and reload deduplication", async (t) => {
  const { pixel, graph, pending } = setup(t);
  track("PageView", []);
  track("PageView", []);
  track("ViewContent", item);
  track("ViewContent", item);
  track("AddToCart", item);
  track("AddToCart", item);
  location.pathname = "/checkout";
  track("PageView", []);
  track("InitiateCheckout", [item]);
  track("InitiateCheckout", [item]);
  t.mock.method(performance, "getEntriesByType", () => [{ type: "reload" }]);
  const reload = await import("../src/lib/events.js?reload");
  reload.track("PageView", []);
  reload.track("InitiateCheckout", [item]);
  location.pathname = "/product/royal-panjabi";
  reload.track("PageView", []);
  reload.track("ViewContent", item);
  await Promise.all(pending);
  assert.equal(pixel.length, 8);
  assert.equal(graph.length, 8);
  assert.equal(new Set(pixel.map((p) => p[3].eventID)).size, 8);
  for (const [, name, params, { eventID }] of pixel) {
    const payload = graph.find((p) => p.data[0].event_id === eventID);
    assert.equal(payload.test_event_code, "TEST-MOCK");
    const event = payload.data[0];
    assert.equal(event.event_name, name);
    assert.match(
      event.event_source_url,
      /\/(product\/royal-panjabi|checkout)$/,
    );
    assert.equal(event.user_data.fbp, "fb.1.1700000000000.42");
    assert.equal(event.user_data.fbc, "fb.1.1700000000000.click");
    if (name !== "PageView") assert.deepEqual(event.custom_data, params);
  }
});
test("Purchase shares accepted reference and canonical data, hashes consented phone, ignores replay and rejects public Purchase", async (t) => {
  const { pixel, graph } = setup(t);
  const receipt = { reference: "AUR-test", total: 1030 };
  const status = await sendMeta(
    "Purchase",
    receipt.reference,
    1030,
    [item.slug],
    req({}),
    {
      phone: "01700000000",
      contents: [{ id: item.slug, quantity: 1, item_price: 950 }],
    },
  );
  assert.equal(status, "accepted");
  trackAcceptedPurchase(receipt, [item]);
  trackAcceptedPurchase(receipt, [item]);
  assert.equal(pixel.length, 1);
  const event = graph[0].data[0];
  assert.equal(event.event_id, pixel[0][3].eventID);
  assert.deepEqual(event.custom_data, pixel[0][2]);
  assert.equal(event.event_source_url, origin + "/checkout");
  assert.deepEqual(event.user_data.country, [
    createHash("sha256").update("bd").digest("hex"),
  ]);
  assert.deepEqual(event.user_data.ph, [
    createHash("sha256").update("8801700000000").digest("hex"),
  ]);
  assert.equal(
    (
      await POST(
        req({
          name: "Purchase",
          eventId: crypto.randomUUID(),
          time: Math.floor(Date.now() / 1000),
          path: "/checkout",
          lines: [item],
        }),
      )
    ).status,
    400,
  );
});
test("both channels honor opt-out; GPC, explicit consent and safe Graph failures", async (t) => {
  const { graph, pixel } = setup(t);
  document.cookie = "aurelian_marketing=denied";
  track("AddToCart", item);
  assert.equal(pixel.length, 0);
  for (const headers of [
    { cookie: document.cookie },
    { "sec-gpc": "1" },
    { "x-meta-preference": "deny" },
  ])
    assert.equal(
      await sendMeta("Purchase", "ref", 1, [], req({}, headers)),
      "skipped",
    );
  process.env.NEXT_PUBLIC_META_REQUIRE_CONSENT = "true";
  assert.equal(
    await sendMeta("Purchase", "ref", 1, [], req({}, { cookie: "" })),
    "skipped",
  );
  delete process.env.NEXT_PUBLIC_META_REQUIRE_CONSENT;
  await sendMeta("Purchase", "ref", 1, [], req({}, { cookie: "" }), {
    phone: "01700000000",
  });
  assert.equal(graph[0].data[0].user_data.ph, undefined);
  const logs = [];
  t.mock.method(console, "warn", (...args) => logs.push(args));
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      events_received: 0,
      error: { code: 190, message: "SECRET" },
    }),
  );
  assert.equal(
    (
      await POST(
        req({
          name: "ViewContent",
          eventId: crypto.randomUUID(),
          time: Math.floor(Date.now() / 1000),
          path: "/product/test",
          lines: [item],
        }),
      )
    ).status,
    502,
  );
  assert.deepEqual(logs, [
    ["Meta CAPI rejected event", "ViewContent", 200, 190],
  ]);
});

test("cold Pixel bootstrap queues ViewContent and retries a transient CAPI failure with the original ID", async (t) => {
  const { pixel } = setup(t);
  delete window.fbq;
  let scriptUrl;
  document.createElement = () => ({});
  document.head = {
    appendChild: (script) => {
      scriptUrl = script.src;
    },
  };
  const posts = [];
  let finish;
  const retried = new Promise((resolve) => {
    finish = resolve;
  });
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "/api/capi");
    posts.push(JSON.parse(options.body));
    if (posts.length === 1) return new Response(null, { status: 502 });
    finish();
    return new Response(null, { status: 204 });
  });
  location.pathname = "/product/cold-start";
  track("ViewContent", item);
  await retried;
  assert.equal(window.fbq.disablePushState,true);
  assert.equal(scriptUrl, "https://connect.facebook.net/en_US/fbevents.js");
  assert.deepEqual(window.fbq.queue[0], ["init", "1518042049641368"]);
  assert.equal(window.fbq.queue[1][3].eventID, posts[0].eventId);
  assert.deepEqual(posts[0], posts[1]);
  assert.equal(window.fbq.queue.length, 2);
  assert.equal(pixel.length, 0);
});

test("blocked cookies cannot interrupt checkout; blocked storage and Pixel cannot suppress GA purchase", (t) => {
  setup(t);
  const ga = [];
  window.gtag = (...args) => ga.push(args);
  Object.defineProperty(document, "cookie", {
    configurable: true,
    get() {
      throw Error("Storage blocked");
    },
  });
  assert.doesNotThrow(() => track("AddToCart", item));
  Object.defineProperty(document, "cookie", {
    configurable: true,
    value: cookies,
  });
  sessionStorage.getItem = () => {
    throw Error("Storage blocked");
  };
  window.fbq = () => {
    throw Error("Pixel blocked");
  };
  const receipt = { reference: "AUR-blocked", total: 1030 };
  trackAcceptedPurchase(receipt, [item]);
  trackAcceptedPurchase(receipt, [item]);
  assert.equal(ga.filter((args) => args[1] === "purchase").length, 1);
});

test("cold ViewContent sends the same ID after the SDK creates its real browser cookie", async (t) => {
  const { pixel, graph, pending } = setup(t);
  const events = new EventTarget();
  window.addEventListener = events.addEventListener.bind(events);
  window.removeEventListener = events.removeEventListener.bind(events);
  document.cookie = "aurelian_marketing=granted";
  location.pathname = "/product/new-visit";
  track("ViewContent", item);
  assert.equal(pixel.length, 1);
  assert.equal(pending.length, 0);
  document.cookie = cookies;
  await new Promise((resolve) => setTimeout(resolve, 150));
  await Promise.all(pending);
  assert.equal(graph.length, 1);
  assert.equal(graph[0].data[0].event_id, pixel[0][3].eventID);
});
