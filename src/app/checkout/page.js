"use client";
import { shippingRates } from "../../lib/shipping.mjs";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { readLines, sessionValue, applyPrices } from "../../lib/cart.mjs";
import { citySuggestions, districtFor, districts } from "../../lib/address.mjs";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useCart } from "../../context/CartContext";
import { sizeLabel } from "../../lib/catalog.mjs";
import {
  track,
  trackAcceptedPurchase,
  browserAllowsMeta,
} from "../../lib/events";
const emptyLines = [];
const taka = (n) => n.toLocaleString("en-BD") + " টাকা";
export default function Checkout() {
  return (
    <Suspense>
      <CheckoutMode />
    </Suspense>
  );
}
function CheckoutMode() {
  const mode = useSearchParams().get("mode") === "direct" ? "direct" : "bag";
  return <CheckoutForm key={mode} mode={mode} />;
}
function CheckoutForm({ mode }) {
  const { lines, complete, refreshPrices } = useCart(),
    [direct, setDirect] = useState(null),
    [district, setDistrict] = useState(""),
    [invalidField, setInvalidField] = useState(""),
    [zone, setZone] = useState("dhaka"),
    [error, setError] = useState(""),
    [result, setResult] = useState(null),
    [busy, setBusy] = useState(false),
    lock = useRef(false),
    tracked = useRef(false);
  useEffect(() => {
    if (mode === "direct")
      queueMicrotask(() =>
        setDirect(readLines(sessionValue("aurelian_direct"))),
      );
  }, [mode]);
  const selected = mode === "direct" ? (direct ?? emptyLines) : lines,
    area = districtFor(district),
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
    if (lock.current || !selected.length) return;
    const form = e.currentTarget;
    setInvalidField("");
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
      const serialized = JSON.stringify(body);
      const digest = Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(serialized),
          ),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      let saved;
      try {
        saved = JSON.parse(sessionValue("order_attempt") || "null");
      } catch {
        saved = null;
      }
      const sameAttempt =
        saved?.digest === digest || saved?.body === serialized;
      const key = sameAttempt ? saved.key : crypto.randomUUID();
      const verifyMessage =
        "অর্ডার পৌঁছেছে কি না নিশ্চিত হওয়া যায়নি। আবার অর্ডার দেওয়ার আগে হোয়াটসঅ্যাপে যোগাযোগ করুন।";
      if (sameAttempt && saved.unconfirmed)
        throw Error(
          verifyMessage + (saved.reference ? " " + saved.reference : ""),
        );
      const attempt = { digest, key, unconfirmed: true };
      sessionValue("order_attempt", JSON.stringify(attempt));
      let response, data;
      try {
        const session = sessionValue("checkout_session") || crypto.randomUUID();
        sessionValue("checkout_session", session);
        response = await fetch("/api/order", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": key,
            "X-Checkout-Session": session,
            "X-Meta-Preference": browserAllowsMeta() ? "allow" : "deny",
          },
          body: serialized,
        });
        if (response.status === 429) {
          // The proxy can return HTML. HTTP 429 is already a definite rejection.
          const header = response.headers.get("Retry-After") || "";
          const seconds = /^\d+$/.test(header)
            ? Number(header)
            : Math.ceil((Date.parse(header) - Date.now()) / 1000);
          const wait =
            Number.isSafeInteger(seconds) && seconds > 0
              ? seconds.toLocaleString("bn-BD") + " সেকেন্ড পরে"
              : "কিছুক্ষণ পরে";
          data = {
            error:
              "অল্প সময়ে অনেকবার অর্ডারের চেষ্টা হয়েছে। " +
              wait +
              " আবার চেষ্টা করুন।",
          };
        } else {
          data = await response.json();
        }
      } catch {
        throw Error(verifyMessage);
      }
      if (data.uncertain) {
        sessionValue(
          "order_attempt",
          JSON.stringify({ ...attempt, reference: data.reference }),
        );
        throw Error(verifyMessage + " " + data.reference);
      }
      if (!response.ok)
        sessionValue("order_attempt", JSON.stringify({ digest, key }));
      if (response.status === 409 && Array.isArray(data.prices)) {
        if (mode === "direct") {
          const updated = applyPrices(selected, data.prices);
          setDirect(updated);
          sessionValue("aurelian_direct", JSON.stringify(updated));
        } else refreshPrices(data.prices);
        throw Error(data.error);
      }
      if (!response.ok && data.field) {
        setInvalidField(data.field);
        const control =
          data.field === "zone"
            ? form.querySelector('[name="zone"]:checked')
            : form.elements.namedItem(data.field);
        if (control) control.focus();
        else
          form
            .querySelector('[role="alert"]')
            ?.scrollIntoView({ block: "center" });
        throw Error(data.error);
      }
      if (
        !response.ok &&
        (response.status === 403 ||
          response.status === 429 ||
          data.code?.startsWith("checkout_"))
      )
        throw Error(data.error || "কিছুক্ষণ পরে আবার চেষ্টা করুন।");
      if (!response.ok)
        throw Error(
          response.status === 422
            ? "তথ্যগুলো ও পণ্যের স্টক আবার যাচাই করুন।"
            : response.status === 409
              ? "পণ্যের মূল্য পরিবর্তন হয়েছে। ব্যাগে ফিরে যাচাই করুন।"
              : response.status === 502
                ? "টেলিগ্রামে অর্ডার পাঠানো সম্ভব হয়নি।"
                : "এই মুহূর্তে অর্ডার নিশ্চিত করা যাচ্ছে না। ফারদিনের সঙ্গে হোয়াটসঅ্যাপে যোগাযোগ করুন।",
        );
      setResult(data);
      try {
        trackAcceptedPurchase(data, data.lines);
      } catch {
        /* Analytics never affects acceptance. */
      }
      if (mode === "direct") sessionValue("aurelian_direct", null);
      else complete(selected);
      sessionValue("order_attempt", null);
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
        <form
          className="checkout-form"
          onSubmit={submit}
          onInvalid={(event) => {
            if (event.target.validity.valueMissing)
              event.target.setCustomValidity("এই ঘরে তথ্য লিখুন।");
          }}
          onInput={(event) => event.target.setCustomValidity?.("")}
          onChange={() => setInvalidField("")}
        >
          <fieldset>
            <legend>আপনার তথ্য</legend>
            <label>
              আপনার নাম
              <input
                aria-invalid={invalidField === "name"}
                aria-describedby={
                  invalidField === "name" ? "checkout-error" : undefined
                }
                name="name"
                autoComplete="name"
                required
                placeholder="যেমন: সুমন"
                maxLength={100}
              />
            </label>
            <label>
              মোবাইল নম্বর
              <input
                aria-invalid={invalidField === "phone"}
                aria-describedby={
                  invalidField === "phone" ? "checkout-error" : undefined
                }
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={32}
                placeholder="যেমন: ০১৭১২৩৪৫৬৭৮"
              />
            </label>
          </fieldset>
          <fieldset>
            <legend>ডেলিভারির ঠিকানা</legend>
            <label>
              জেলা
              <input
                aria-invalid={invalidField === "district"}
                aria-describedby={
                  invalidField === "district" ? "checkout-error" : undefined
                }
                name="district"
                list="district-options"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                required
                maxLength={80}
                autoComplete="address-level1"
                placeholder="যেমন: ঢাকা"
              />
            </label>
            <label>
              থানা / উপজেলা
              <input
                aria-invalid={invalidField === "thana"}
                aria-describedby={
                  invalidField === "thana" ? "checkout-error" : undefined
                }
                name="thana"
                list="thana-options"
                required
                maxLength={80}
                autoComplete="address-level2"
                placeholder="যেমন: ধানমন্ডি"
              />
            </label>
            <label>
              বিস্তারিত ঠিকানা
              <textarea
                aria-invalid={invalidField === "address"}
                aria-describedby={
                  invalidField === "address" ? "checkout-error" : undefined
                }
                name="address"
                placeholder="বাড়ি, রাস্তা, মহল্লা বা গ্রাম"
                autoComplete="street-address"
                required
                maxLength={500}
              />
            </label>
            <div
              className="delivery-zones"
              role="radiogroup"
              aria-invalid={invalidField === "zone"}
              aria-label="ডেলিভারির এলাকা"
            >
              <span>ডেলিভারির এলাকা</span>
              {Object.entries(shippingRates).map(([id, fee]) => (
                <label key={id}>
                  <input
                    type="radio"
                    name="zone"
                    value={id}
                    checked={zone === id}
                    aria-describedby={
                      invalidField === "zone" ? "checkout-error" : undefined
                    }
                    onChange={() => setZone(id)}
                  />
                  {id === "dhaka" ? "ঢাকার ভিতরে" : "ঢাকার বাইরে"} ·{" "}
                  {fee.toLocaleString("bn-BD")} টাকা
                </label>
              ))}
            </div>
            <label>
              বিশেষ নির্দেশনা (ঐচ্ছিক)
              <textarea
                aria-invalid={invalidField === "note"}
                aria-describedby={
                  invalidField === "note" ? "checkout-error" : undefined
                }
                name="note"
                placeholder="যেমন: পৌঁছে ফোন করবেন"
                maxLength={500}
              />
            </label>
          </fieldset>
          <datalist id="district-options">
            {districts.map(([en, bn]) => (
              <option key={en} value={bn}>
                {en}
              </option>
            ))}
          </datalist>
          <datalist id="thana-options">
            {[
              ...(area?.[2] || []),
              ...(area?.[0] === "Dhaka" ? citySuggestions : []),
            ].map(([en, bn]) => (
              <option key={en} value={bn}>
                {en}
              </option>
            ))}
          </datalist>
          <p id="checkout-error" tabIndex={-1} role="alert">
            {error}
          </p>
          <button className="button" disabled={busy || !selected.length}>
            {busy ? "অর্ডার পাঠানো হচ্ছে…" : "ক্যাশ অন ডেলিভারিতে অর্ডার করুন"}
          </button>
        </form>
        <aside className="summary">
          <h2>আপনার অর্ডার</h2>
          {selected.map((i) => (
            <div
              className="receipt-item"
              key={JSON.stringify([i.slug, i.size])}
            >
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
