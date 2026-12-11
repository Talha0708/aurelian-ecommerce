"use client";
import { sizeGuides } from "../lib/size-guide.mjs";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { collections, money } from "../lib/catalog.mjs";
import SaleCountdown from "./SaleCountdown";
import Price from "./Price";
import Purchase from "./Purchase";
import ProductCard from "./ProductCard";
import { track } from "../lib/events";
export default function ProductClient({ product: p, relatedProducts, productUrl }) {
  const [idx, select] = useState(0),
    [recent, setRecent] = useState([]),
    start = useRef(0),
    guide = useRef(null),
    zoom = useRef(null),
    last = useRef("");
  useEffect(() => {
    if (last.current === p.slug) return;
    last.current = p.slug;
    track("ViewContent", p);
    try {
      const history = JSON.parse(
        localStorage.getItem("aurelian_history") || "[]",
      ).filter((i) => i.slug !== p.slug);
      queueMicrotask(() => setRecent(history));
      localStorage.setItem(
        "aurelian_history",
        JSON.stringify(
          [{ slug: p.slug, title: p.title }, ...history].slice(0, 5),
        ),
      );
    } catch {}
  }, [p]);
  const guideData = sizeGuides[p.category];
  const [age, setAge] = useState(1);
  return (
    <section className="section product-story">
      <Link className="crumb" href={"/collections/" + p.category}>
        {collections[p.category]} / {p.title}
      </Link>
      <div className="detail">
        <div>
          <button
            className="gallery"
            aria-label="Zoom product photograph"
            onClick={() => zoom.current.showModal()}
            onTouchStart={(e) => (start.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              const d = start.current - e.changedTouches[0].clientX;
              if (p.photos.length && Math.abs(d) > 45)
                select(
                  (idx + (d > 0 ? 1 : -1) + p.photos.length) % p.photos.length,
                );
            }}
          >
            {p.photos[idx] && (
              <Image
                src={p.photos[idx]}
                fill
                priority
                sizes="(max-width:700px) 100vw,50vw"
                alt={p.title}
              />
            )}
          </button>
          <div className="thumbs">
            {p.photos.map((s, i) => (
              <button
                aria-label={"View photograph " + (i + 1)}
                key={s}
                onClick={() => select(i)}
              >
                <Image src={s} width={52} height={65} alt="" />
              </button>
            ))}
          </div>
        </div>
        <div>
          <small>{collections[p.category]}</small>
          <h1>{p.title}</h1>
          <Price product={p}/>
          {p.offerEndsAt && <SaleCountdown key={p.offerEndsAt} deadline={p.offerEndsAt} />}
          <p>{p.description.split(/Includes(?:\s*:\s*|\s+)/i)[0]}</p>
          {/includes(?:\s*:\s*|\s+)/i.test(p.description) && (
            <details open>
              <summary>সেটে যা থাকছে</summary>
              <p>
                {p.description
                  .split(/Includes(?:\s*:\s*|\s+)/i)
                  .slice(1)
                  .join(" ")}
              </p>
            </details>
          )}
          {guideData && (
            <button
              className="underline"
              onClick={() => guide.current.showModal()}
            >
              সাইজ গাইড
            </button>
          )}
          <div id="buy" className="buy-panel">
            <Purchase product={p} />
          </div>
          <details>
            <summary>ডেলিভারি ও ফেরত</summary>
            <p>
              ক্যাশ অন ডেলিভারি। ঢাকার ভেতরে ৮০ টাকা, বাইরে ১৩০ টাকা।{" "}
              <Link href="/shipping">ডেলিভারির তথ্য</Link> ·{" "}
              <Link href="/returns">ফেরতের নিয়ম</Link>
            </p>
          </details>
          <a href="https://wa.me/8801987573397">হোয়াটসঅ্যাপে জিজ্ঞেস করুন ↗</a>{" · "}
          <a href={"https://wa.me/?text="+encodeURIComponent(p.title+" "+productUrl)}>পণ্য শেয়ার করুন ↗</a>
        </div>
      </div>
      {guideData && (
        <dialog ref={guide} className="fit-dialog" aria-labelledby="fit-title">
          <button
            className="close"
            aria-label="Close size guide"
            onClick={() => guide.current.close()}
          >
            ×
          </button>
          <small>পোশাকের মাপ · ইঞ্চি</small>
          <h2 id="fit-title">{guideData.title}</h2>
          <p>বয়স বেছে পোশাকের আনুমানিক মাপ দেখুন।</p>
          <div className="fit-ages">
            {guideData.rows.map((_, i) => (
              <button
                key={i}
                aria-label={i + 1 + " years"}
                aria-pressed={age === i + 1}
                onClick={() => setAge(i + 1)}
              >
                {(i+1).toLocaleString("bn-BD")}
              </button>
            ))}
          </div>
          <dl className="measurements">
            {guideData.fields.map((label, i) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{guideData.rows[age - 1][i].toLocaleString("bn-BD")} ইঞ্চি</dd>
              </div>
            ))}
          </dl>
          <details open>
            <summary>মাপ নেবেন যেভাবে</summary>
            <p>
              মাপসই একটি পোশাক সমতলে রাখুন। বুকের এক পাশ থেকে অন্য পাশ মেপে দ্বিগুণ করুন। জামার লম্বা কাঁধ থেকে নিচ পর্যন্ত এবং প্যান্টের লম্বা কোমর থেকে নিচ পর্যন্ত মাপুন।
            </p>
          </details>
          <a href="https://wa.me/8801987573397">সাইজ নিয়ে সাহায্য নিন ↗</a>
        </dialog>
      )}
      <dialog ref={zoom} aria-label={p.title}>
        <button
          className="close"
          aria-label="Close zoom"
          onClick={() => zoom.current.close()}
        >
          ×
        </button>
        {p.photos[idx] && (
          <Image src={p.photos[idx]} width={900} height={1125} alt={p.title} />
        )}
      </dialog>
      {relatedProducts.length > 0 && (
        <>
          <h2>একই কালেকশনের পোশাক</h2>
          <div className="product-grid">
            {relatedProducts.map((r) => (
              <ProductCard heading="h3" key={r.slug} product={r} />
            ))}
          </div>
        </>
      )}
      {recent.length > 0 && (
        <>
          <h2>সম্প্রতি দেখেছেন</h2>
          {recent.map((r) => (
            <p key={r.slug}>
              <Link href={"/product/" + r.slug}>{r.title}</Link>
            </p>
          ))}
        </>
      )}
      <a className="sticky-buy button" href="#buy">
        {p.available ? "সাইজ বেছে অর্ডার করুন" : "স্টক দেখুন"} ·{" "}
        {money(p.price)}
      </a>
    </section>
  );
}
