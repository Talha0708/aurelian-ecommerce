"use client";
import { shippingRates } from "../../lib/shipping.mjs";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useCart } from "../../context/CartContext";
import { sizeLabel } from "../../lib/catalog.mjs";
import { track } from "../../lib/events";
const taka = (n) => n.toLocaleString("en-BD") + " টাকা";
export default function Checkout() {
  const { lines, complete } = useCart(),
    [direct, setDirect] = useState(null),
    [zone, setZone] = useState("dhaka"),
    [error, setError] = useState(""),
    [result, setResult] = useState(null),
    [busy, setBusy] = useState(false),
    lock = useRef(false),
    tracked = useRef(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("mode") === "direct")
      queueMicrotask(() =>
        setDirect(
          JSON.parse(sessionStorage.getItem("aurelian_direct") || "[]"),
        ),
      );
  }, []);
  const selected = direct ?? lines,
    shipping = shippingRates[zone],
    subtotal = selected.reduce((n, i) => n + i.price * i.quantity, 0);
  useEffect(() => {
    if (
      selected.length &&
      !tracked.current &&
      !(
        new URLSearchParams(location.search).get("mode") === "direct" && !direct
      )
    ) {
      tracked.current = true;
      track("InitiateCheckout", selected);
    }
  }, [selected, direct]);
  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const body = {
        expectedTotal: subtotal + shipping,
        ...Object.fromEntries(new FormData(e.currentTarget)),
        lines: selected.map(({ slug, size, quantity }) => ({
          slug,
          size,
          quantity,
        })),
      };
      const serialized = JSON.stringify(body),
        saved = JSON.parse(sessionStorage.getItem("order_attempt") || "null"),
        key = saved?.body === serialized ? saved.key : crypto.randomUUID();
      const verifyMessage =
        "অর্ডার পৌঁছেছে কি না নিশ্চিত হওয়া যায়নি। আবার অর্ডার দেওয়ার আগে হোয়াটসঅ্যাপে যোগাযোগ করুন।";
      if (saved?.body === serialized && saved.unconfirmed)
        throw Error(
          verifyMessage + (saved.reference ? " " + saved.reference : ""),
        );
      const attempt = { body: serialized, key, unconfirmed: true };
      sessionStorage.setItem("order_attempt", JSON.stringify(attempt));
      let response, data;
      try {
        response = await fetch("/api/order", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": key,
          },
          body: serialized,
        });
        data = await response.json();
      } catch {
        throw Error(verifyMessage);
      }
      if (data.uncertain) {
        sessionStorage.setItem(
          "order_attempt",
          JSON.stringify({ ...attempt, reference: data.reference }),
        );
        throw Error(verifyMessage + " " + data.reference);
      }
      if (!response.ok)
        sessionStorage.setItem(
          "order_attempt",
          JSON.stringify({ body: serialized, key }),
        );
      if (!response.ok)
        throw Error(
          response.status === 422
            ? "তথ্যগুলো ও পণ্যের স্টক আবার যাচাই করুন।"
            : response.status === 409
              ? "দাম বা স্টক বদলেছে। ব্যাগে ফিরে যাচাই করুন।"
              : response.status === 429
                ? "কিছুক্ষণ পর আবার চেষ্টা করুন।"
                : "এই মুহূর্তে অর্ডার নিশ্চিত করা যাচ্ছে না। ফারদিনের সঙ্গে হোয়াটসঅ্যাপে যোগাযোগ করুন।",
        );
      setResult(data);
      if (process.env.NEXT_PUBLIC_ENABLE_TRACKING === "true") {
        try {
          const marker = "purchase:" + data.reference;
          if (!sessionStorage.getItem(marker)) {
            sessionStorage.setItem(marker, "1");
            window.fbq?.(
              "track",
              "Purchase",
              { value: data.total, currency: "BDT" },
              { eventID: data.reference },
            );
            window.gtag?.("event", "purchase", {
              transaction_id: data.reference,
              value: data.total,
              currency: "BDT",
            });
          }
        } catch {
          /* Analytics cannot change the confirmed order. */
        }
      }
      if (direct) sessionStorage.removeItem("aurelian_direct");
      else complete(selected);
      sessionStorage.removeItem("order_attempt");
    } catch (err) {
      setError(err.message || "Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (result)
    return (
      <section className="section">
        <h1>অর্ডার নিশ্চিত হয়েছে</h1>
        <p>অর্ডার নম্বর {result.reference}</p>
        <p>পণ্য হাতে পেয়ে দেবেন {taka(result.total)}</p>
        <Link href="/">আরও কেনাকাটা করুন →</Link>
      </section>
    );
  return (
    <section className="section order-page">
      <small>সারা দেশে ক্যাশ অন ডেলিভারি</small>
      <h1>অর্ডার সম্পন্ন করুন</h1>
      <div className="detail">
        <form className="checkout-form" onSubmit={submit}>
          <fieldset>
            <legend>আপনার তথ্য</legend>
            <label>
              পুরো নাম
              <input
                name="name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={100}
              />
            </label>
            <label>
              মোবাইল নম্বর
              <input
                name="phone"
                onInput={(e) => {
                  e.currentTarget.value = e.currentTarget.value.replace(
                    /[০-৯]/g,
                    (d) => String(d.charCodeAt(0) - 0x09e6),
                  );
                }}
                type="tel"
                autoComplete="tel"
                required
                pattern="([+]?(88))?01[3-9][0-9]{8}"
                placeholder="01XXXXXXXXX"
              />
            </label>
          </fieldset>
          <fieldset>
            <legend>ডেলিভারির ঠিকানা</legend>
            <label>
              জেলা
              <input
                name="district"
                required
                minLength={2}
                maxLength={80}
                autoComplete="address-level1"
                placeholder="যেমন: ঢাকা"
              />
            </label>
            <label>
              থানা / উপজেলা
              <input
                name="thana"
                required
                minLength={2}
                maxLength={80}
                autoComplete="address-level2"
                placeholder="যেমন: ধানমন্ডি"
              />
            </label>
            <label>
              বিস্তারিত ঠিকানা
              <textarea
                name="address"
                placeholder="বাড়ি, রাস্তা, মহল্লা বা গ্রাম"
                autoComplete="street-address"
                required
                minLength={8}
                maxLength={500}
              />
            </label>
            <label>
              ডেলিভারির এলাকা
              <select
                name="zone"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
              >
                <option value="dhaka">
                  ঢাকা শহরের ভেতরে · ৳
                  {shippingRates.dhaka.toLocaleString("bn-BD")}
                </option>
                <option value="outside">
                  ঢাকা শহরের বাইরে · ৳
                  {shippingRates.outside.toLocaleString("bn-BD")}
                </option>
              </select>
            </label>
            <label>
              বিশেষ নির্দেশনা (ঐচ্ছিক)
              <textarea name="note" maxLength={500} />
            </label>
          </fieldset>
          <p role="alert">{error}</p>
          <button className="button" disabled={busy || !selected.length}>
            {busy ? "অর্ডার পাঠানো হচ্ছে…" : "ক্যাশ অন ডেলিভারিতে অর্ডার করুন"}
          </button>
        </form>
        <aside className="summary">
          <h2>আপনার অর্ডার</h2>
          {selected.map((i) => (
            <div className="receipt-item" key={i.slug + i.size}>
              {i.image && <Image src={i.image} alt="" width={56} height={70} />}
              <p>
                {i.title} · {sizeLabel(i.size)} × {i.quantity} —{" "}
                {taka(i.price * i.quantity)}
              </p>
            </div>
          ))}
          <dl className="bill-breakdown">
            <div>
              <dt>পণ্যের মোট</dt>
              <dd>{taka(subtotal)}</dd>
            </div>
            <div>
              <dt>ডেলিভারি চার্জ</dt>
              <dd>{taka(selected.length ? shipping : 0)}</dd>
            </div>
          </dl>
          <div className="bill-total" aria-live="polite">
            <span>সর্বমোট</span>
            <strong>{taka(selected.length ? subtotal + shipping : 0)}</strong>
          </div>
          <p>
            <a href="https://wa.me/8801987573397">হোয়াটসঅ্যাপে সাহায্য নিন ↗</a>
          </p>
        </aside>
      </div>
    </section>
  );
}
