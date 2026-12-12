"use client";
import Link from "next/link";
import { Gift } from "lucide-react";
import { useEffect, useRef, useState } from "react";
const bn = {
  "THE LITTLE ROYALS COLLECTION — NOW LIVE":
    "লিটল রয়্যালস কালেকশন এখন পাওয়া যাচ্ছে",
  "FLAT 50% OFF ON KIDS' COLLECTION": "শিশুদের কালেকশনে ৫০% ছাড়",
  "5-PIECE PARTY DRESS — ONLY ৳850": "৫ পিস পার্টি সেট · ৳৮৫০",
  "4-PIECE KOTI PANJABI SET — ONLY ৳950": "৪ পিস কটি পাঞ্জাবি সেট · ৳৯৫০",
  "SIZES 1–9 YEARS | SHOP NOW": "১–৯ বছরের সাইজ থেকে বেছে নিন",
};
export default function AnnouncementBar({ headlines = [] }) {
  const viewport = useRef(null), group = useRef(null);
  const [layout, setLayout] = useState({ copies: 2, width: 0 });
  useEffect(() => {
    if (!group.current || !viewport.current) return;
    const measure = () => {
      const width = group.current.getBoundingClientRect().width;
      if (width > 0) setLayout({ width, copies: Math.ceil(viewport.current.clientWidth / width) + 1 });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport.current);
    observer.observe(group.current);
    return () => observer.disconnect();
  }, [headlines.length]);
  return headlines.length ? (
    <aside className="announcement" aria-label="ঘোষণা">
      <Link href="/collections/all?audience=kids" className="announcement-window" ref={viewport}>
        <span className="announcement-track" style={{ "--travel": -layout.width + "px", "--duration": layout.width / 42 + "s" }}>
          {Array.from({length: layout.copies}, (_, copy) => (
            <span className="announcement-group" key={copy} ref={copy === 0 ? group : undefined} aria-hidden={copy > 0 || undefined}>
              {headlines.map((headline, i) => <span className="announcement-item" key={i}><Gift aria-hidden="true" size={17}/>{bn[headline] || headline}</span>)}
            </span>
          ))}
        </span>
      </Link>
    </aside>
  ) : null;
}
