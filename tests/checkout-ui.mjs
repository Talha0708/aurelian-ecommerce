import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { createCheckout } from "../src/lib/checkout.mjs";
import { deliverOrder } from "../src/lib/telegram-order.mjs";
const origin = process.env.PREVIEW_URL || "http://127.0.0.1:3195";
if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname))
  throw Error("Local test only");
const slug = "arctic-royal-4-pcs-panjabi-set",
  product = {
    id: "fixture",
    slug,
    title: "Arctic Royal",
    regular: 1900,
    price: 950,
    variants: Object.fromEntries(
      Array.from({ length: 9 }, (_, i) => [i + 1 + " Yrs", 20]),
    ),
  };
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const requests = [],
    receipts = [];
  const handler = createCheckout({
    freshProducts: async () => [
      product,
      ...Array.from({ length: 10 }, (_, i) => ({
        ...product,
        slug: "fixture-" + i,
        id: "fixture-" + i,
      })),
    ],
    deliver: (order, reference) =>
      deliverOrder(order, reference, {
        token: "mock",
        chatId: "mock",
        siteUrl: origin,
        fetcher: async (url, opts) => {
          receipts.push(opts.body.get("text"));
          return Response.json({ ok: true, result: { message_id: 7 } });
        },
      }),
    trackPurchase: async () => {},
  });
  await p
    .context()
    .addCookies([{ name: "aurelian_marketing", value: "denied", url: origin }]);
  await p.route(
    /facebook\.com|facebook\.net|google-analytics|googletagmanager|\/api\/capi/,
    (r) => r.abort(),
  );
  await p.route("**/api/order", async (r) => {
    const req = r.request();
    requests.push(req.postDataJSON());
    await new Promise((resolve) => setTimeout(resolve, 250));
    const res = await handler(
      new Request(req.url(), {
        method: "POST",
        headers: req.headers(),
        body: req.postData(),
      }),
    );
    await r.fulfill({
      status: res.status,
      contentType: "application/json",
      body: await res.text(),
    });
  });
  const openProduct = () => p.goto(origin + "/product/" + slug);
  const button = (name) => p.getByRole("button", { name, exact: true });
  const age = async (n) => button(n.toLocaleString("bn-BD") + " বছর").click();
  const orderNow = () => button("এখনই অর্ডার করুন").click();
  const bag = () => p.getByRole("button", { name: /ব্যাগ \(/ }).click();
  const checkout = () =>
    p.getByRole("link", { name: "অর্ডার করুন", exact: true }).click();
  const count = async (n) => {
    await p.waitForFunction(
      (w) => document.querySelectorAll(".receipt-item").length === w,
      n,
    );
  };
  const fill = async (phone) => {
    for (const [name, val] of Object.entries({
      name: "Test customer",
      phone,
      district: "ঢাকা",
      thana: "ধানমন্ডি",
      address: "Local automated example address",
    }))
      await p.locator('[name="' + name + '"]').fill(val);
  };
  const submit = () =>
    p
      .locator(
        ".checkout-form button[type=submit], .checkout-form button.button",
      )
      .click();
  await openProduct();
  await button("Zoom product photograph").click();
  await button("Close zoom").click();
  await button("সাইজ গাইড").click();
  await button("Close size guide").click();
  await age(1);
  const qty = p.locator("#buy input");
  const plus = button("পরিমাণ বাড়ান"),
    minus = button("পরিমাণ কমান");
  assert.ok(await minus.isDisabled());
  for (let n = 1; n <= 10; n++) {
    if (n > 1) await plus.tap();
    assert.equal(
      await p.locator("#buy output").innerText(),
      "৳" + (950 * n).toLocaleString("bn-BD"),
    );
  }
  await minus.tap();
  assert.equal(await qty.inputValue(), "9");
  await qty.fill("");
  assert.equal(await qty.inputValue(), "");
  await qty.fill("২৫");
  await qty.blur();
  assert.equal(await qty.inputValue(), "20");
  assert.ok(await plus.isDisabled());
  await qty.fill("0");
  await qty.blur();
  assert.equal(await qty.inputValue(), "1");
  await qty.fill("৩");
  await age(2);
  assert.equal(await qty.inputValue(), "3");
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.locator(".sticky-buy").tap();
  await p.getByText(/× 3/).waitFor();
  assert.match(await p.locator(".bill-total").innerText(), /2,930/);
  await openProduct();
  for (let i = 1; i <= 9; i++) {
    await age(i);
    await button("ব্যাগে রাখুন").click();
    await button("Close bag").click();
  }
  await age(1);
  await orderNow();
  await count(1);
  await bag();
  await checkout();
  await count(9);
  await p.reload();
  await count(9);
  assert.match(await p.locator(".bill-total").innerText(), /8,630/);
  await bag();
  const first = p.locator(".bag-line").first();
  await first.getByLabel("Increase quantity").click();
  await first.getByLabel("Decrease quantity").click();
  await first.getByRole("button", { name: "বাদ দিন" }).click();
  await button("Close bag").click();
  await count(8);
  await p.reload();
  await count(8);
  await p.goBack();
  await p.goForward();
  await count(8);
  await openProduct();
  await age(1);
  await button("ব্যাগে রাখুন").click();
  await checkout();
  await count(9);
  await openProduct();
  await age(4);
  await qty.fill("2");
  await orderNow();
  await count(1);
  await fill("+880 1700-000000");
  await p.locator('[name="district"]').fill("চট্টগ্রাম");
  await submit();
  await p.getByText("এই ঠিকানার জন্য ‘ঢাকার বাইরে’ বেছে নিন।").waitFor();
  assert.equal(
    await p.locator("[name=phone]").inputValue(),
    "+880 1700-000000",
  );
  await p.locator('[name="zone"][value="outside"]').check();
  await p.locator('[name="district"]').fill("Daka");
  await p.locator('[name="thana"]').fill("Demora পাড়া ২");
  await p.locator('[name="address"]').fill("৭/B");
  await submit();
  await p.getByText("অর্ডার নিশ্চিত হয়েছে").waitFor();
  assert.equal(requests.at(-1).lines.length, 1);
  assert.equal(requests.at(-1).lines[0].size, "4 Yrs");
  assert.equal(requests.at(-1).expectedTotal, 2030);
  assert.match(receipts.at(-1), /Thana \/ Upazila: Demora পাড়া ২/);
  assert.match(receipts.at(-1), /ঠিকানা যাচাই/);
  assert.match(receipts.at(-1), /Quantity: 2/);
  await bag();
  await checkout();
  await count(9);
  await fill("123");
  await submit();
  await p.getByText("সঠিক মোবাইল নম্বর লিখুন।").waitFor();
  assert.equal(await p.locator("[name=name]").inputValue(), "Test customer");
  await p.locator("[name=phone]").fill("০১৭০০০০০০০০");
  await p.route(
    "**/api/order",
    (r) =>
      r.fulfill({
        status: 429,
        headers: { "Retry-After": "59" },
        contentType: "text/html",
        body: "Too many requests",
      }),
    { times: 1 },
  );
  await submit();
  await p.getByRole("alert").filter({ hasText: "৫৯ সেকেন্ড" }).waitFor();
  assert.equal(await p.locator("[name=name]").inputValue(), "Test customer");
  await count(9);
  assert.equal(await p.getByText("অর্ডার নিশ্চিত হয়েছে").count(), 0);
  assert.equal(receipts.length, 1);
  await submit();
  await p.getByText("অর্ডার নিশ্চিত হয়েছে").waitFor();
  assert.equal(requests.at(-1).lines.length, 9);
  assert.equal(requests.at(-1).expectedTotal, 8630);
  assert.equal(receipts.length, 2);
  for (let n = 1; n <= 9; n++)
    assert.ok(receipts[1].includes("Size / age: " + n + " Yrs"));
  await bag();
  await p.getByText("ব্যাগে এখনো কোনো পণ্য নেই।").waitFor();
  await button("Close bag").click();
  const isolated = await b.newPage();
  await isolated.route(
    /facebook\.com|facebook\.net|google-analytics|googletagmanager|\/api\/(capi|order)/,
    (r) => r.abort(),
  );
  await isolated.addInitScript(() => {
    Storage.prototype.getItem = Storage.prototype.setItem = () => {
      throw Error("Storage denied");
    };
  });
  isolated.on("pageerror", (e) => errors.push(e.message));
  await isolated.goto(origin + "/product/" + slug);
  await isolated.getByRole("button", { name: "১ বছর", exact: true }).click();
  await isolated
    .getByRole("button", { name: "ব্যাগে রাখুন", exact: true })
    .click();
  await isolated.getByRole("link", { name: "অর্ডার করুন", exact: true }).click();
  await isolated.locator(".receipt-item").first().waitFor();
  await isolated.close();
  for (const totalLines of [1, 8, 10]) {
    const testPage = await b.newPage();
    await testPage
      .context()
      .addCookies([
        { name: "aurelian_marketing", value: "denied", url: origin },
      ]);
    await testPage.route(
      /facebook\.com|facebook\.net|google-analytics|googletagmanager|\/api\/capi/,
      (r) => r.abort(),
    );
    await testPage.route("**/api/order", async (r) => {
      const req = r.request();
      const res = await handler(
        new Request(req.url(), {
          method: "POST",
          headers: req.headers(),
          body: req.postData(),
        }),
      );
      await r.fulfill({
        status: res.status,
        contentType: "application/json",
        body: await res.text(),
      });
    });
    await testPage.goto(origin + "/checkout");
    await testPage.evaluate(
      (n) =>
        localStorage.setItem(
          "aurelian_cart",
          JSON.stringify(
            Array.from({ length: n }, (_, i) => ({
              slug: "fixture-" + i,
              title: "Example " + i,
              size: "১ বছর",
              price: 900,
              quantity: 1,
              max: 20,
            })),
          ),
        ),
      totalLines,
    );
    await testPage.reload();
    await testPage.locator(".receipt-item").first().waitFor();
    for (const [k, v] of Object.entries({
      name: "Local test",
      phone: "8801700000000",
      district: "Dhaka",
      thana: "Dhanmondi",
      address: "Local checkout fixture",
    }))
      await testPage.locator('[name="' + k + '"]').fill(v);
    await testPage.locator(".checkout-form button.button").click();
    await testPage.getByText(/নতুন মোট দেখে/).waitFor();
    assert.equal(await testPage.locator(".receipt-item").count(), totalLines);
    await testPage.locator(".checkout-form button.button").click();
    await testPage.getByText("অর্ডার নিশ্চিত হয়েছে").waitFor();
    const receipt = receipts.at(-1);
    for (let i = 0; i < totalLines; i++)
      assert.ok(receipt.includes("/product/fixture-" + i));
    await testPage.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    "Passed multi-size bag, direct isolation, refresh, quantities, removal, validation, form retention, complete mocked Telegram receipts and selective clearing",
  );
} finally {
  await b.close();
}
