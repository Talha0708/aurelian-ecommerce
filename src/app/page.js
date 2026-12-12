import Image from "next/image";
import Link from "next/link";
import { listProducts } from "../lib/contentful";
import SaleCountdown from "../components/SaleCountdown";
import Arrivals from "../components/Arrivals";
import RoyalHero from "../components/RoyalHero";
import CategoryNav from "../components/CategoryNav";
import { Truck, Banknote, ArrowLeftRight, Headset } from "lucide-react";
import { collections, money } from "../lib/catalog.mjs";
export const metadata = { alternates: { canonical: "/" } };
export const dynamic = "force-dynamic";
export default async function Home() {
  const products = await listProducts();
  const kids = products
    .filter((p) => p.category.startsWith("kids-"))
    .sort((a, b) => Number(b.available) - Number(a.available));
  const deadlines = kids.filter(p => p.available).map(p => Date.parse(p.offerEndsAt)).filter(Number.isFinite);
  const nextEnd = Math.min(...deadlines);
  return (
    <>
      <RoyalHero />
      <div className="royal-services">
        {[[Truck,"দ্রুত ডেলিভারি","সারা বাংলাদেশে","/shipping"],[Banknote,"ক্যাশ অন ডেলিভারি","পণ্য হাতে পেয়ে পেমেন্ট","/shipping"],[ArrowLeftRight,"রিটার্ন ও এক্সচেঞ্জ","নিয়ম অনুযায়ী","/returns"],[Headset,"গ্রাহক সহায়তা","হোয়াটসঅ্যাপে কথা বলুন","https://wa.me/8801987573397"]].map(([Icon,title,detail,href])=><Link key={title} href={href}><Icon aria-hidden="true"/><span><strong>{title}</strong><small>{detail}</small></span></Link>)}
      </div>
      <CategoryNav/>
      <Arrivals products={[...kids].sort((a, b) => b.created.localeCompare(a.created))}/>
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
                    {id === "kids-koti-panjabi" ? "কটি পাঞ্জাবি" : "পার্টি সেট"}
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
