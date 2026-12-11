import Filters from "../../../components/Filters";
import { notFound } from "next/navigation";
import { collections,sizeLabel } from "../../../lib/catalog.mjs";
import { listProducts } from "../../../lib/contentful";
import ProductCard from "../../../components/ProductCard";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }) {
  const { category } = await params;
  return {
    title: collections[category] || "সব কালেকশন",
    description: (collections[category] || "অরেলিয়ান কালেকশন") + " থেকে পছন্দের পণ্য, দাম ও স্টক দেখুন।",
    alternates: { canonical: "/collections/" + category },
  };
}
export default async function Collection({ params, searchParams }) {
  const { category } = await params,
    q = await searchParams;
  if (category !== "all" && !Object.hasOwn(collections, category)) notFound();
  const all = await listProducts();
  const products = all
    .filter(
      (p) =>
        (category === "all" || p.category === category) &&
        (!q.category || p.category === q.category) &&
        (!q.audience || p.category.startsWith("kids-")) &&
        (!q.q || (p.title+" "+collections[p.category]).toLowerCase().includes(String(q.q).toLowerCase())) &&
        (!q.size || p.variants[q.size] > 0) &&
        (!q.max || p.price <= Number(q.max)) &&
        (!q.available || p.available),
    )
    .sort((a, b) =>
      q.sort === "low"
        ? a.price - b.price
        : q.sort === "high"
          ? b.price - a.price
          : Number(b.available)-Number(a.available) || b.created.localeCompare(a.created),
    );
  return (
    <section className="section">
      <small>কালেকশন</small>
      <h1>{collections[category] || "সব কালেকশন"}</h1>
      <Filters>
        <form className="filter-form">
          <label>
            পণ্য খুঁজুন
            <input type="search" name="q" defaultValue={q.q} />
          </label>
          {category === "all" && (
            <label>
              Category
              <select name="category" defaultValue={q.category}>
                <option value="">সব</option>
                {Object.entries(collections).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            বয়স বা সাইজ
            <select name="size" defaultValue={q.size}>
              <option value="">সব সাইজ</option>
              {[...new Set(all.flatMap((p) => p.sizes))]
                .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
                .map((s) => (
                  <option key={s} value={s}>{sizeLabel(s)}</option>
                ))}
            </select>
          </label>
          <label>
            সর্বোচ্চ দাম (৳)
            <input type="number" min="0" name="max" defaultValue={q.max} />
          </label>
          <label>
            সাজান
            <select name="sort" defaultValue={q.sort}>
              <option value="">নতুন আগে</option>
              <option value="low">কম দাম আগে</option>
              <option value="high">বেশি দাম আগে</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              name="available"
              defaultChecked={!!q.available}
            />{" "}
            শুধু স্টকে আছে
          </label>
          {q.audience && <input type="hidden" name="audience" value="kids" />}
          <button className="button">দেখুন</button>
        </form>
      </Filters>
      <p>
        {products.length.toLocaleString("bn-BD")}টি পণ্য{" "}
        {Object.entries(q)
          .filter(([key, value]) => key !== "focus" && value)
          .map(([, value]) => value)
          .join(" · ")}{" "}
        <a className="underline" href={"/collections/" + category}>
          ফিল্টার মুছুন
        </a>
      </p>
      <div className="product-grid">
        {products.map((p) => (
          <ProductCard product={p} key={p.id} />
        ))}
      </div>
    </section>
  );
}
