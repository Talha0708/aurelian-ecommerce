"use client";
import Link from "next/link";
import { useState } from "react";
const bn = {
  "THE LITTLE ROYALS COLLECTION — NOW LIVE":
    "লিটল রয়্যালস কালেকশন এখন পাওয়া যাচ্ছে",
  "FLAT 50% OFF ON KIDS' COLLECTION": "শিশুদের কালেকশনে ৫০% ছাড়",
  "5-PIECE PARTY DRESS — ONLY ৳850": "৫ পিস পার্টি সেট · ৳৮৫০",
  "4-PIECE KOTI PANJABI SET — ONLY ৳950": "৪ পিস কোটি পাঞ্জাবি সেট · ৳৯৫০",
  "SIZES 1–9 YEARS | SHOP NOW": "১–৯ বছরের সাইজ থেকে বেছে নিন",
};
export default function AnnouncementBar({ headlines = [] }) {
  const [index, select] = useState(0);
  return headlines.length ? (
    <aside className="announcement">
      <Link href="/collections/all?audience=kids">
        {bn[headlines[index % headlines.length]] ||
          headlines[index % headlines.length]}
      </Link>
      {headlines.length > 1 && (
        <button
          aria-label="Next announcement"
          onClick={() => select((i) => (i + 1) % headlines.length)}
        >
          {" "}
          ›
        </button>
      )}
    </aside>
  ) : null;
}
