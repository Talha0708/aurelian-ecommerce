import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const url = process.env.PREVIEW_URL || "http://127.0.0.1:3179";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname))
  throw Error("Use a local preview");
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  headless: true,
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(
    /facebook\.com|facebook\.net|google-analytics|googletagmanager/,
    (route) => route.abort(),
  );
  await page.route("**/api/capi", (route) => route.fulfill({ status: 204 }));
  await page.goto(url);
  await page.getByRole("heading", { level: 1 }).waitFor();
  const product = await page
    .locator('.product-grid a[href*="/product/"]')
    .first()
    .getAttribute("href");
  for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of [
      "/",
      "/collections/kids-party-dress",
      product,
      "/checkout",
    ]) {
      await page.goto(url + path, { waitUntil: "domcontentloaded" });
      await page.locator("h1").first().waitFor();
      if (width <= 430) {
        const nav = page.getByRole("navigation", { name: "কালেকশনসমূহ" });
        const chips = nav.locator("a");
        assert.equal(
          await nav.evaluate((n) => getComputedStyle(n).gap),
          "12px",
        );
        const boxes = await chips.evaluateAll((nodes) =>
          nodes.map((n) => {
            const b = n.getBoundingClientRect();
            return [b.left, b.right, b.height, getComputedStyle(n).whiteSpace];
          }),
        );
        assert.equal(boxes.length, 5);
        for (let i = 0; i < boxes.length; i++) {
          assert.ok(boxes[i][2] >= 44 && boxes[i][3] === "nowrap");
          if (i) assert.ok(Math.abs(boxes[i][0] - boxes[i - 1][1] - 12) < 1);
        }
        if (path === "/")
          assert.equal(await nav.locator("[aria-current]").count(), 0);
        const word = await page.locator(".wordmark").first().boundingBox();
        const actions = await page.locator(".mast nav").boundingBox();
        assert.ok(
          Math.abs(word.x + word.width / 2 - width / 2) < 1 &&
            word.x + word.width < actions.x,
        );
        for (const btn of await page.locator(".mast button").all()) {
          const b = await btn.boundingBox();
          assert.ok(b.width >= 44 && b.height >= 44);
        }
      }
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + "px overflow " + path,
      );
    }
    console.log(width + "px: four routes fit");
  }
  await page.goto(url + product);
  await page.setViewportSize({ width: 360, height: 800 });
  for (const chip of await page.locator(".department-nav a").all()) {
    const path = await chip.getAttribute("href");
    await chip.click();
    await page.waitForURL(url + path);
    await page.waitForFunction(() => {
      const r = document
        .querySelector('.department-nav [aria-current="page"]')
        ?.getBoundingClientRect();
      return r && r.left >= 0 && r.right <= innerWidth;
    });
  }
  await page.goto(url + product);
  await page.getByRole("button", { name: "১ বছর", exact: true }).waitFor();
  const floating = await page.locator(".fardin:visible").boundingBox(),
    sticky = await page.locator(".sticky-buy:visible").boundingBox();
  assert.ok(floating && sticky && sticky.x + sticky.width <= floating.x);
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.getByRole("button", { name: "১ বছর", exact: true }).click();
  await page.getByRole("button", { name: "পরিমাণ বাড়ান", exact: true }).click();
  await page.getByRole("button", { name: "ব্যাগে রাখুন", exact: true }).click();
  await page.getByRole("dialog").getByText("পণ্যের মোট").waitFor();
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("link", { name: "অর্ডার করুন", exact: true }).click();
  await page.getByText(/× 3/).waitFor();
  await page.goto(url + product);
  await page.getByRole("button", { name: "১ বছর", exact: true }).click();
  await page
    .getByRole("button", { name: "এখনই অর্ডার করুন", exact: true })
    .click();
  await page.getByText(/× 1/).waitFor();
  assert.equal(
    await page.locator("form.checkout-form").evaluate((f) => f.checkValidity()),
    false,
  );
  await page.goto(url);
  console.log(
    "Homepage navigation timing (ms)",
    await page.evaluate(() => {
      const n = performance.getEntriesByType("navigation")[0];
      return {
        TTFB: Math.round(n.responseStart),
        domContentLoaded: Math.round(n.domContentLoadedEventEnd),
      };
    }),
  );
  await page.getByRole("button", { name: "পণ্য খুঁজুন" }).click();
  await page.getByLabel("পণ্যের নাম").fill("burgundy");
  await page.getByRole("button", { name: "খুঁজুন", exact: true }).click();
  await page
    .locator(".product-grid")
    .getByText(/Burgundy Elite/i)
    .first()
    .waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Bag, quantity, এখনই অর্ডার করুন isolation, form validation and browser error checks passed",
  );
} finally {
  await browser.close();
}
