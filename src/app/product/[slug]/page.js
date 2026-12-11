import { notFound } from "next/navigation";
import { listProducts } from "../../../lib/contentful";
import ProductClient from "../../../components/ProductClient";
import { collections } from "../../../lib/catalog.mjs";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }) {
  const { slug } = await params,
    p = (await listProducts()).find((x) => x.slug === slug);
  if (!p) notFound();
  return {
    title: p.title,
    description: p.description.slice(0, 180),
    alternates: { canonical: "/product/" + slug },
    openGraph: { title: p.title, images: p.photos.slice(0, 1) },
  };
}
export default async function Page({ params }) {
  const { slug } = await params,
    all = await listProducts(),
    p = all.find((x) => x.slug === slug);
  if (!p) notFound();
  const origin =
      process.env.SITE_URL || "https://aurelian-ecommerce.vercel.app",
    url = new URL("/product/" + slug, origin).href;
  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.title,
      sku: p.id,
      image: p.photos,
      description: p.description,
      offers: {
        "@type": "Offer",
        url,
        price: p.price,
        priceCurrency: "BDT",
        availability:
          "https://schema.org/" + (p.available ? "InStock" : "OutOfStock"),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Home", "/"],
        [collections[p.category], "/collections/" + p.category],
        [p.title, "/product/" + slug],
      ].map(([name, path], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: new URL(path, origin).href,
      })),
    },
  ];
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
      <ProductClient
        key={slug}
        product={p}
        productUrl={url}
        relatedProducts={all
          .filter((x) => x.category === p.category && x.slug !== slug)
          .slice(0, 4)}
      />
    </>
  );
}
