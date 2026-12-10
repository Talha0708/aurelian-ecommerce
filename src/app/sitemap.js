import { listProducts } from "../lib/contentful";
import { collections } from "../lib/catalog.mjs";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  const origin =
    process.env.SITE_URL || "https://aurelian-ecommerce.vercel.app";
  return [
    ...[
      "/",
      "/our-story",
      "/faq",
      "/shipping",
      "/returns",
      "/privacy",
      "/terms",
      "/collections/all",
      ...Object.keys(collections).map((c) => "/collections/" + c),
    ].map((path) => ({ url: new URL(path, origin).href })),
    ...(await listProducts()).map((p) => ({
      url: new URL("/product/" + p.slug, origin).href,
      lastModified: p.updated,
    })),
  ];
}
