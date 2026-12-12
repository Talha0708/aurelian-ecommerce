import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium, devices } from "@playwright/test";
import { createClient } from "contentful";
import { productFromEntry } from "../src/lib/catalog.mjs";
import { createCheckout } from "../src/lib/checkout.mjs";
import { deliverOrder } from "../src/lib/telegram-order.mjs";
const origin = process.env.PREVIEW_URL || "http://127.0.0.1:3195";
if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname))
  throw Error("Local preview required");
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const cms = createClient({
  space: process.env.CONTENTFUL_SPACE_ID,
  accessToken: process.env.CONTENTFUL_ACCESS_TOKEN,
  environment: process.env.CONTENTFUL_ENVIRONMENT || "master",
});
const catalog = (
  await cms.getEntries({ content_type: "product", limit: 1000 })
).items.map((entry) => productFromEntry(entry));
const kids = catalog.filter(
  (p) => p.category.startsWith("kids-") && p.available,
);
assert.ok(kids.length >= 10, "Expected the ten published children's products");
const receipts = [],
  purchases = [];
const checkout = createCheckout({
  freshProducts: async () => catalog,
  deliver: (order, ref) =>
    deliverOrder(order, ref, {
      token: "mock",
      chatId: "mock",
      siteUrl: origin,
      fetcher: async (url, opts) => {
        const form = opts.body;
        receipts.push(form.get("text") || (await form.get("document").text()));
        return Response.json({ ok: true, result: { message_id: 1 } });
      },
    }),
  trackPurchase: async (...args) => purchases.push(args),
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage(devices["Pixel 7"]);
  await page.route(
    /facebook\.com|facebook\.net|google-analytics|googletagmanager|\/api\/capi/,
    (r) => r.abort(),
  );
  await page.route("**/api/order", async (r) => {
    const req = r.request(),
      res = await checkout(
        new Request(req.url(), {
          method: "POST",
          headers: req.headers(),
          body: req.postData(),
        }),
      );
    await r.fulfill({
      status: res.status,
      headers: Object.fromEntries(res.headers),
      body: await res.text(),
    });
  });
  let subtotal = 0;
  for (const [i, product] of kids.entries()) {
    await page.goto(origin + "/product/" + product.slug);
    const buy = page.locator("#buy:visible"),
      add = buy.getByRole("button", { name: "ব্যাগে রাখুন" }),
      qty = buy.locator("input");
    await buy.locator("fieldset button:enabled").first().tap();
    if (i === 0) {
      const size = product.sizes.find((s) => product.variants[s] > 0);
      await qty.fill(String(product.variants[size]));
      await add.tap();
      await page.getByLabel("Close bag").tap();
      await add.tap();
      await buy
        .locator(".purchase-feedback")
        .filter({ hasText: "স্টকে" })
        .waitFor();
      await page.locator(".bag-trigger").tap();
      await page.getByRole("button", { name: "বাদ দিন" }).tap();
      await page.getByLabel("Close bag").tap();
      await qty.fill("1");
    }
    await add.tap();
    await page.getByRole("dialog", { name: "আপনার ব্যাগ" }).waitFor();
    if (i + 1 < kids.length) await page.getByLabel("Close bag").tap();
    assert.equal(
      await page.locator(".bag-badge").innerText(),
      (i + 1).toLocaleString("bn-BD"),
    );
    subtotal += product.price;
  }
  await page.getByRole("link", { name: "অর্ডার করুন", exact: true }).tap();
  await page.locator(".receipt-item").first().waitFor();
  assert.equal(await page.locator(".receipt-item").count(), kids.length);
  for (const [field, value] of Object.entries({
    name: "Test customer",
    phone: "01700000000",
    district: "Dhaka",
    thana: "Dhanmondi",
    address: "Local regression fixture",
  }))
    await page.locator('[name="' + field + '"]').fill(value);
  await page.locator(".checkout-form button.button").tap();
  await page.getByText("অর্ডার নিশ্চিত হয়েছে").waitFor();
  assert.equal(receipts.length, 1);
  assert.equal(purchases.length, 1);
  assert.equal(purchases[0][2], subtotal + 80);
  for (const p of kids) assert.ok(receipts[0].includes("/product/" + p.slug));
  console.log(
    kids.length +
      " published children's products, one mocked receipt, total BDT " +
      (subtotal + 80),
  );
} finally {
  await browser.close();
}
