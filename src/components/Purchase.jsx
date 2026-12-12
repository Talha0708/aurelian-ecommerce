"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "../context/CartContext";
import { money, sizeLabel } from "../lib/catalog.mjs";
import { track } from "../lib/events";
export default function Purchase({ product: p, done, sticky = false }) {
  const [size, set] = useState(p.sizes.length ? "" : "default"),
    [draft, setDraft] = useState("1"),
    panel = useRef(null),
    actions = useRef(null),
    [actionsVisible, showInline] = useState(false),
    [message, say] = useState("");
  const { add } = useCart(),
    router = useRouter(),
    max = p.variants[size] || 0,
    qty = max ? Math.min(max, Math.max(1, Number(draft) || 1)) : 1,
    unavailable = !p.available || Boolean(size && !max);
  useEffect(() => {
    if (!sticky) return;
    const observer = new IntersectionObserver(([entry]) =>
      showInline(entry.isIntersecting),
    );
    observer.observe(actions.current);
    return () => observer.disconnect();
  }, [sticky]);
  function purchase(direct) {
    if (!size) {
      say("আগে সাইজ সিলেক্ট করুন।");
      panel.current.querySelector("fieldset button:not(:disabled)")?.focus();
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
    <div className="purchase" ref={panel}>
      {p.sizes.length > 0 && (
        <fieldset>
          <legend>বয়স বা সাইজ বেছে নিন</legend>
          {p.sizes.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={size === s}
              disabled={!p.variants[s]}
              onClick={() => {
                set(s);
                setDraft(String(Math.min(qty, p.variants[s])));
                say("");
              }}
            >
              {sizeLabel(s)}
            </button>
          ))}
        </fieldset>
      )}
      <div className="quantity-row">
        <div>
          <span>পরিমাণ</span>
          <div className="quantity-stepper">
            <button
              type="button"
              aria-label="পরিমাণ কমান"
              disabled={!max || qty <= 1}
              onClick={() => setDraft(String(qty - 1))}
            >
              −
            </button>
            <input
              aria-label="পণ্যের পরিমাণ"
              type="text"
              inputMode="numeric"
              disabled={!max}
              value={draft}
              onFocus={(e) => e.target.select()}
              onBlur={() => setDraft(String(qty))}
              onChange={(e) => {
                const digits = e.target.value.replace(/[০-৯]/g, (c) =>
                  String(c.charCodeAt(0) - 0x09e6),
                );
                if (/^\d*$/.test(digits)) setDraft(digits);
              }}
            />
            <button
              type="button"
              aria-label="পরিমাণ বাড়ান"
              disabled={!max || qty >= max}
              onClick={() => setDraft(String(qty + 1))}
            >
              +
            </button>
          </div>
        </div>
        <div className="merchandise">
          <span>পণ্যের মোট</span>
          <output>{money(qty * p.price)}</output>
        </div>
      </div>
      <div className="actions" ref={actions}>
        <button
          className="button"
          type="button"
          disabled={unavailable}
          onClick={() => purchase(false)}
        >
          {p.available ? "ব্যাগে রাখুন" : "স্টক শেষ"}
        </button>
        <button
          className="order-now"
          type="button"
          disabled={unavailable}
          onClick={() => purchase(true)}
        >
          এখনই অর্ডার করুন
        </button>
      </div>
      <span role="status" className="purchase-feedback">
        {message}
      </span>
      {sticky && !actionsVisible && (
        <button
          className="sticky-buy button"
          type="button"
          disabled={unavailable}
          onClick={() => purchase(true)}
        >
          {unavailable ? "স্টক শেষ" : size ? "অর্ডার করুন" : "সাইজ বেছে অর্ডার করুন"}{" "}
          · {money(qty * p.price)}
        </button>
      )}
    </div>
  );
}
