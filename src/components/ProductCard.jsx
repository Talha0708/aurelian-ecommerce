"use client";
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { collections } from "../lib/catalog.mjs";
import Price from "./Price";
import Purchase from "./Purchase";
import { Heart } from "lucide-react";
export default function ProductCard({ product: p, heading: Heading = "h2", favourite, onFavourite, recent }) {
  const dialog = useRef(null);
  return (
    <article className="card">
      <div className="card-image">
        <Link href={"/product/" + p.slug}>
          {p.photos[0] && (
            <Image
              src={p.photos[0]}
              fill
              alt={p.title}
              sizes="(max-width:700px) 50vw,25vw"
            />
          )}
        </Link>
        {recent && <span className="royal-new">নতুন</span>}
        {onFavourite && <button className="royal-heart" onClick={onFavourite} aria-pressed={favourite} aria-label={p.title+" পছন্দের তালিকায়"}><Heart size={19} aria-hidden="true" fill={favourite?"currentColor":"none"}/></button>}
        <button className="quick" onClick={() => dialog.current.showModal()}>
          সাইজ ও অর্ডার
        </button>
      </div>
      <small>{collections[p.category]}</small>
      <Link href={"/product/" + p.slug}>
        <Heading>{p.title}</Heading>
      </Link>
      <Price product={p}/>
      <small>{p.available ? "স্টকে আছে" : "স্টক শেষ"}</small>
      <dialog ref={dialog} aria-label={p.title}>
        <button
          className="close"
          onClick={() => dialog.current.close()}
          aria-label="Close quick view"
        >
          ×
        </button>
        <h2>{p.title}</h2>
        <Price product={p}/>
        <Purchase product={p} done={() => dialog.current.close()} />
        <Link href={"/product/" + p.slug}>পণ্যের বিস্তারিত →</Link>
      </dialog>
    </article>
  );
}
