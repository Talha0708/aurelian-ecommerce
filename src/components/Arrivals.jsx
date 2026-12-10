"use client";
import { useState } from "react";
import Link from "next/link";
import ProductCard from "./ProductCard";
export default function Arrivals({ products }) {
  const [active, setActive] = useState("all");
  const options = [
    ["all", "সব"],
    ["kids-koti-panjabi", "কোটি পাঞ্জাবি"],
    ["kids-party-dress", "পার্টি সেট"],
  ];
  return (
    <section className="section arrivals" id="outfits">
      <div className="section-head">
        <h1>পছন্দের পোশাক বেছে নিন</h1>
        <Link href="/collections/all?audience=kids">সব পোশাক →</Link>
      </div>
      <div className="arrival-switch">
        {options.map(([id, name]) => (
          <button
            aria-pressed={active === id}
            key={id}
            onClick={() => setActive(id)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="product-grid">
        {products
          .filter((p) => active === "all" || p.category === active)
          .map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
      </div>
    </section>
  );
}
