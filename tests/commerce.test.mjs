import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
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
test("database reserves once, rejects oversell, rolls back failed multi-line order", async () => {
  const db = await PGlite.create();
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role;",
    );
    await db.exec(
      await readFile(
        new URL("../database/orders.sql", import.meta.url),
        "utf8",
      ),
    );
    await db.exec("insert into aurelian_inventory values ('p1','1 Yrs',2)");
    const order = quote(body, [p]),
      key = crypto.randomUUID();
    const accept = (id, obj) =>
      db.query("select accept_aurelian_order($1,$2,$3) as receipt", [
        id,
        JSON.stringify(obj),
        "test",
      ]);
    const first = (await accept(key, order)).rows[0].receipt;
    assert.ok(first.created);
    assert.deepEqual((await accept(key, order)).rows[0].receipt, {
      ...first,
      created: false,
    });
    await assert.rejects(accept(crypto.randomUUID(), order));
    await assert.rejects(accept(key, { ...order, name: "Different" }));
    await db.exec("update aurelian_inventory set remaining=2");
    await assert.rejects(
      accept(crypto.randomUUID(), {
        ...order,
        items: [...order.items, { ...order.items[0], id: "z-missing" }],
      }),
    );
    assert.equal(
      (await db.query("select remaining from aurelian_inventory")).rows[0]
        .remaining,
      2,
    );
    assert.equal(
      (await db.query("select count(*)::int n from aurelian_orders")).rows[0].n,
      1,
    );
  } finally {
    await db.close();
  }
});
