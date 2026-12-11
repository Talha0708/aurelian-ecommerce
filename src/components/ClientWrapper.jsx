"use client";
import FardinSupport from "./FardinSupport";
import { track } from "../lib/events";
import { usePathname, useSearchParams } from "next/navigation";

import Link from "next/link";
import { Suspense, useRef, useEffect } from "react";
import Image from "next/image";
import { CartProvider, useCart } from "../context/CartContext";
import { money, collections, sizeLabel } from "../lib/catalog.mjs";
function PageViews() {
  const path = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    track("PageView", []);
  }, [path, query]);
  return null;
}
function Header() {
  const search = useRef(null),
    menu = useRef(null),
    bag = useRef(null),
    { lines, open, setOpen, change } = useCart();
  useEffect(() => {
    if (open && !bag.current.open) bag.current.showModal();
    else if (!open && bag.current.open) bag.current.close();
  }, [open]);
  return (
    <>
      <Suspense fallback={null}><PageViews /></Suspense>
      <header className="mast">
        <button
          onClick={() => menu.current.showModal()}
          aria-label="Open collections menu"
        >
          ☰ <span>কালেকশন</span>
        </button>
        <Link className="wordmark" href="/">
          AURELIAN
        </Link>
        <nav>
          <button
            onClick={() => search.current.showModal()}
            aria-label="পণ্য খুঁজুন"
          >
            খুঁজুন
          </button>
          <button onClick={() => setOpen(true)}>
            ব্যাগ ({lines.reduce((n, i) => n + i.quantity, 0)})
          </button>
        </nav>
      </header>
      <nav className="department-nav" aria-label="Departments">
        {Object.entries(collections).map(([id, label]) => (
          <Link key={id} href={"/collections/" + id}>
            {label}
          </Link>
        ))}
      </nav>
      <dialog className="search-sheet" ref={search} aria-label="পণ্য খুঁজুন">
        <button
          className="close"
          aria-label="Close search"
          onClick={() => search.current.close()}
        >
          ×
        </button>
        <h2>কোন পোশাকটি খুঁজছেন?</h2>
        <form action="/collections/all">
          <label>
            পণ্যের নাম
            <input
              type="search"
              name="q"
              placeholder="যেমন Burgundy বা পাঞ্জাবি"
              required
            />
          </label>
          <button className="button">খুঁজুন</button>
        </form>
        <p>কালেকশন দেখুন</p>
        {Object.entries(collections).map(([id, label]) => (
          <Link
            key={id}
            onClick={() => search.current.close()}
            href={"/collections/" + id}
          >
            {label} ↗
          </Link>
        ))}
      </dialog>
      <dialog className="drawer" ref={menu} aria-label="কালেকশন">
        <button
          className="close"
          aria-label="Close navigation"
          onClick={() => menu.current.close()}
        >
          ×
        </button>
        <h2>কালেকশন</h2>
        {Object.entries(collections).map(([id, label]) => (
          <Link
            key={id}
            href={"/collections/" + id}
            onClick={() => menu.current.close()}
          >
            {label} →
          </Link>
        ))}
      </dialog>
      <dialog
        className="drawer bag-sheet"
        ref={bag} aria-label="আপনার ব্যাগ"
        onClose={() => setOpen(false)}
      >
        <button
          className="close"
          aria-label="Close bag"
          onClick={() => setOpen(false)}
        >
          ×
        </button>
        <h2>আপনার ব্যাগ</h2>
        {!lines.length && <p>ব্যাগে এখনো কোনো পণ্য নেই।</p>}
        {lines.map((i) => (
          <div className="bag-line" key={JSON.stringify([i.slug,i.size])}>
            {i.image && <Image src={i.image} width={62} height={78} alt="" />}
            <div>
              <strong>{i.title}</strong>
              <p>
                {sizeLabel(i.size)} · {money(i.price)}
              </p>
              <button
                aria-label="Decrease quantity"
                disabled={i.quantity <= 1}
                onClick={() => change(i, i.quantity - 1)}
              >
                −
              </button>{" "}
              {i.quantity}{" "}
              <button
                aria-label="Increase quantity"
                disabled={i.quantity >= i.max}
                onClick={() => change(i, i.quantity + 1)}
              >
                +
              </button>{" "}
              <button onClick={() => change(i, 0)}>বাদ দিন</button>
            </div>
          </div>
        ))}
        <p className="bag-subtotal">
          পণ্যের মোট{" "}
          <strong>
            {money(lines.reduce((sum, i) => sum + i.price * i.quantity, 0))}
          </strong>
        </p>
        {!!lines.length && (
          <Link
            className="button"
            href="/checkout"
            onClick={() => setOpen(false)}
          >
            অর্ডার করুন
          </Link>
        )}
        <button onClick={() => setOpen(false)}>আরও কেনাকাটা করুন</button>
      </dialog>
    </>
  );
}
export default function ClientWrapper({ children }) {
  return (
    <CartProvider>
      <Header />
      <main>{children}</main><FardinSupport/>
    </CartProvider>
  );
}
