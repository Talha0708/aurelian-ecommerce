"use client";
import { useEffect, useState } from "react";
import { Sprout } from "lucide-react";
import ProductCard from "./ProductCard";
export default function Arrivals({ products }) {
  const [saved, setSaved] = useState([]), [onlySaved, filter] = useState(false);
  useEffect(() => {
    try {
      const items = JSON.parse(localStorage.getItem("aurelian_favourites") || "[]");
      if (Array.isArray(items)) queueMicrotask(()=>setSaved(items.filter(id=>typeof id==="string")));
    } catch {}
  },[]);
  function toggle(id){
    const next=saved.includes(id)?saved.filter(item=>item!==id):[...saved,id];
    setSaved(next);
    if (!next.length) filter(false);
    try { localStorage.setItem("aurelian_favourites",JSON.stringify(next)); } catch {}
  }
  const recent=products.slice(0,3);
  return (
    <section className="section arrivals" id="outfits">
      <header className="royal-heading">
        <h2><Sprout aria-hidden="true"/>সাম্প্রতিক কালেকশন<Sprout aria-hidden="true"/></h2>
        <p>নতুন ডিজাইন, ছোটদের উৎসবের জন্য</p>
        {saved.some(id=>products.some(p=>p.id===id)) && <button onClick={()=>filter(!onlySaved)} aria-pressed={onlySaved}>{onlySaved?"সাম্প্রতিক পণ্য দেখুন":"পছন্দের পণ্য দেখুন"}</button>}
      </header>
      <div className="product-grid">
        {(onlySaved ? products.filter(p=>saved.includes(p.id)) : products)
          .map((p) => (
            <ProductCard key={p.id} product={p} heading="h3" favourite={saved.includes(p.id)} onFavourite={()=>toggle(p.id)} recent={recent.some(item=>item.id===p.id)}/>
          ))}
      </div>
    </section>
  );
}
