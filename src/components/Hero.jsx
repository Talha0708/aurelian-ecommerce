"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import Price from "./Price";
const edits = [
  ["kids-party-dress", "পার্টি সেট", "৫ পিস"],
  ["kids-koti-panjabi", "কোটি পাঞ্জাবি", "৪ পিস"],
];
export default function Hero({ images, products }) {
  const [page, setPage] = useState(0);
  const racks = edits.map(([id, name, pieces]) => {
    const items = products
      .filter((p) => p.category === id && p.photos.length)
      .sort(
        (a, b) =>
          Number(b.available) - Number(a.available) || rank(a) - rank(b),
      );
    return { id, name, pieces, items };
  });
  function rank(p) {
    const index = images.findIndex((url) => p.photos.includes(url));
    return index === -1 ? Infinity : index;
  }
  return (
    <section className="shop-window">
      <header className="window-heading">
        <div>
          <span>লিটল রয়্যালস কালেকশন</span>
          <h1>ছোটদের উৎসবের পোশাক</h1>
        </div>
        <Link href="/collections/all?audience=kids">
          সব পোশাক দেখুন <b aria-hidden="true">↗</b>
        </Link>
      </header>
      <div className="window-grid">
        {racks.map(({ id, name, pieces, items }) => {
          const product = items[page % items.length];
          if (!product) return null;
          return (
            <Link
              className="window-look"
              key={id}
              href={"/product/" + product.slug}
            >
              <div className="window-image">
                <Image
                  fill
                  priority={id === "kids-party-dress"}
                  src={product.photos[0]}
                  alt={product.title}
                  sizes="(max-width:700px) 46vw, 28vw"
                />
              </div>
              <div className="window-caption">
                <small>{pieces} · ১–৯ বছর</small>
                <h2>{name}</h2>
                <Price product={product} />
                <span className="window-buy">সাইজ বেছে নিন →</span>
              </div>
            </Link>
          );
        })}
      </div>
      <div className="window-foot">
        <span>পণ্য হাতে পেয়ে টাকা দিন</span>
        {racks.some((r) => r.items.length > 1) && (
          <button onClick={() => setPage((n) => n + 1)}>
            অন্য ডিজাইন দেখুন →
          </button>
        )}
      </div>
    </section>
  );
}
