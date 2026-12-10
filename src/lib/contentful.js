import { createClient } from "contentful";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { productFromEntry } from "./catalog.mjs";
const client = createClient({
  space: process.env.CONTENTFUL_SPACE_ID,
  accessToken: process.env.CONTENTFUL_ACCESS_TOKEN,
  environment: process.env.CONTENTFUL_ENVIRONMENT || "master",
  retryOnError: false,
  timeout: 8000,
});
export async function freshProducts() {
  const products = [];
  let skip = 0;
  do {
    const page = await client.getEntries({
      content_type: "product",
      limit: 100,
      skip,
      order: ["sys.id"],
    });
    products.push(
      ...page.items
        .filter((x) => x.fields.slug && x.fields.title)
        .map((x) => productFromEntry(x)),
    );
    skip += page.items.length;
    if (skip >= page.total || !page.items.length) break;
  } while (true);
  return products;
}
const cachedProducts = unstable_cache(freshProducts, ["catalog-v2"], {
  revalidate: 60,
  tags: ["catalog"],
});
export const listProducts = cache(async () => {
  const products = await cachedProducts();
  if (!process.env.ORDER_DB_URL || !process.env.ORDER_DB_SERVICE_KEY)
    return products;
  const url = new URL(
    "/rest/v1/aurelian_inventory?select=product_id,size,remaining",
    process.env.ORDER_DB_URL,
  );
  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      apikey: process.env.ORDER_DB_SERVICE_KEY,
      Authorization: "Bearer " + process.env.ORDER_DB_SERVICE_KEY,
    },
  });
  if (!response.ok) throw Error("Inventory unavailable");
  const rows = await response.json();
  const stock = new Map(
    rows.map((r) => [JSON.stringify([r.product_id, r.size]), r.remaining]),
  );
  return products.map((p) => {
    const variants = Object.fromEntries(
      Object.entries(p.variants).map(([size, n]) => [
        size,
        Math.min(n, stock.get(JSON.stringify([p.id, size])) || 0),
      ]),
    );
    return {
      ...p,
      variants,
      available: Object.values(variants).some((n) => n > 0),
    };
  });
});
export const readCampaign = unstable_cache(
  async (type, field) => {
    try {
      const page = await client.getEntries({ content_type: type, limit: 1 });
      return (page.items[0]?.fields[field] || []).filter(
        (v) => typeof v === "string",
      );
    } catch {
      return [];
    }
  },
  ["campaign-v1"],
  { revalidate: 120, tags: ["campaign"] },
);
