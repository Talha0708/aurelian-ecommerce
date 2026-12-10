"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "../context/CartContext";
import {sizeLabel} from "../lib/catalog.mjs";
import { track } from "../lib/events";
export default function Purchase({ product: p, done }) {
  const [size, set] = useState(p.sizes.length ? "" : "default"),
    [qty, count] = useState(1),
    [message, say] = useState("");
  const { add } = useCart(),
    router = useRouter(),
    max = p.variants[size] || 0;
  function purchase(direct) {
    if (!size) {
      say("আগে সাইজ সিলেক্ট করুন।");
      return;
    }
    if (!add(p, size, qty, direct)) {
      say("এই সাইজের যতটি স্টকে আছে, আপনার ব্যাগে ততটিই রয়েছে।");
      return;
    }
    if (!direct) track("AddToCart", p, qty);
    done?.();
    if (direct) router.push("/checkout?mode=direct");
  }
  return (
    <div className="purchase">
      {p.sizes.length > 0 && (
        <fieldset>
          <legend>বয়স বা সাইজ বেছে নিন</legend>
          {p.sizes.map((s) => (
            <button
              key={s}
              aria-pressed={size === s}
              disabled={!p.variants[s]}
              onClick={() => {
                set(s);
                count(1);
                say("");
              }}
            >
              {sizeLabel(s)}
            </button>
          ))}
        </fieldset>
      )}
      <label>
        পরিমাণ{" "}
        <input
          type="number"
          min="1"
          max={max || 1}
          value={qty}
          onChange={(e) =>
            count(
              Math.max(
                1,
                Math.min(max, Math.floor(Number(e.target.value) || 1)),
              ),
            )
          }
        />
      </label>
      <div className="actions">
        <button
          className="button"
          disabled={!p.available || Boolean(size && !max)}
          onClick={() => purchase(false)}
        >
          {p.available ? "ব্যাগে রাখুন" : "স্টক শেষ"}
        </button>
        <button
          className="order-now"
          disabled={!p.available || Boolean(size && !max)}
          onClick={() => purchase(true)}
        >
          এখনই অর্ডার করুন
        </button>
      </div>
      <span role="status" className="purchase-feedback">
        {message}
      </span>
    </div>
  );
}
