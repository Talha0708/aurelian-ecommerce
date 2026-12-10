import Image from "next/image";
import Link from "next/link";
import { listProducts } from "../lib/contentful";
import SaleCountdown from "../components/SaleCountdown";
import Arrivals from "../components/Arrivals";
import { collections, money } from "../lib/catalog.mjs";
export const metadata = { alternates: { canonical: "/" } };
export const dynamic = "force-dynamic";
export default async function Home() {
  const products = await listProducts();
  const kids = products
    .filter((p) => p.category.startsWith("kids-"))
    .sort((a, b) => Number(b.available) - Number(a.available));
  const now = Date.now();
  const deadlines = kids.filter(p => p.available).map(p => Date.parse(p.offerEndsAt)).filter(end => end > now);
  const nextEnd = Math.min(...deadlines);
  return (
    <>
      <Image className="veranda-banner" src="/aurelian-veranda.webp" width={2006} height={784} sizes="100vw" preload alt="অরেলিয়ানের বারান্দায় কোটি পাঞ্জাবি ও পার্টি সেট পরা দুই শিশু" />
      {Number.isFinite(nextEnd) && <SaleCountdown homepage deadline={new Date(nextEnd).toISOString()} />}
      <nav className="age-shop" aria-label="Shop available outfits by age">
        <strong>বয়স অনুযায়ী কিনুন</strong>
        <div>
          {Array.from({ length: 9 }, (_, i) => (
            <Link
              key={i}
              href={
                "/collections/all?audience=kids&size=" +
                encodeURIComponent(i + 1 + " Yrs")
              }
            >
              {(i + 1).toLocaleString("bn-BD")} বছর
            </Link>
          ))}
        </div>
      </nav>
      <Arrivals
        products={[...kids].sort((a, b) => b.created.localeCompare(a.created))}
      />
      <section className="section">
        <div className="section-head">
          <h2>কালেকশন ঘুরে দেখুন</h2>
        </div>
        <div className="look-grid">
          {["kids-koti-panjabi", "kids-party-dress"].map((id) => {
            const group = kids.filter((p) => p.category === id);
            const p =
              group.find((x) => x.available && x.photos.length) || group[0];
            if (!p) return null;
            return (
              <Link key={id} className="look-card" href={"/collections/" + id}>
                <div className="look-photo">
                  {p.photos[0] && (
                    <Image
                      src={p.photos[0]}
                      fill
                      sizes="(max-width:700px) 36vw,18vw"
                      alt={p.title}
                    />
                  )}
                </div>
                <div>
                  <small>
                    {id === "kids-koti-panjabi" ? "৪ পিসের সেট" : "৫ পিসের সেট"}
                  </small>
                  <h3>
                    {id === "kids-koti-panjabi" ? "কোটি পাঞ্জাবি" : "পার্টি সেট"}
                  </h3>
                  <p>শুরু {money(Math.min(...group.map((x) => x.price)))}</p>
                  <span>সব দেখুন →</span>
                </div>
              </Link>
            );
          })}
        </div>
        <div className="category-list">
          {Object.entries(collections)
            .filter(([id]) => !id.startsWith("kids-"))
            .map(([id, name]) => (
              <Link key={id} href={"/collections/" + id}>
                {name} ↗
              </Link>
            ))}
        </div>
      </section>
    </>
  );
}
