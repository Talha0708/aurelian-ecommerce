"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { collections } from "../lib/catalog.mjs";

export default function CategoryNav(){
  const path = usePathname(), nav = useRef(null);
  useEffect(() => {
    const rail = nav.current, active = rail.querySelector('[aria-current="page"]');
    if (!active || rail.clientWidth >= rail.scrollWidth) return;
    const chip = active.getBoundingClientRect(), bounds = rail.getBoundingClientRect();
    if (chip.left < bounds.left + 16 || chip.right > bounds.right - 16)
      rail.scrollLeft += chip.left - bounds.left - (rail.clientWidth - chip.width) / 2;
  }, [path]);
  return <nav className="department-nav" ref={nav} aria-label="কালেকশনসমূহ">
    {Object.entries(collections).map(([id,label])=><Link key={id} href={"/collections/"+id} aria-current={path==="/collections/"+id?"page":undefined}>{label}</Link>)}
  </nav>;
}
