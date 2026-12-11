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
  const now = Date.now();
  return products.map(product =>
    product.offerEndsAt && Date.parse(product.offerEndsAt) <= now
      ? { ...product, price: product.regular, offerEndsAt: null }
      : product
  );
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
