"use client";
import FardinSupport from "./FardinSupport";
import { Menu, Search, ShoppingBag } from "lucide-react";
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
    departments = useRef(null),
    path = usePathname(),
    { lines, open, setOpen, change } = useCart();
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  useEffect(() => {
    const nav = departments.current;
    const active = nav.querySelector('[aria-current="page"]');
    if (!active || nav.scrollWidth <= nav.clientWidth) return;
    const chip = active.getBoundingClientRect(), bounds = nav.getBoundingClientRect();
    if (chip.left < bounds.left + 16 || chip.right > bounds.right - 16)
      nav.scrollLeft += chip.left - bounds.left - (nav.clientWidth - chip.width) / 2;
  }, [path]);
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
          aria-label="কালেকশন মেনু খুলুন"
        >
          <Menu aria-hidden="true" /><span className="desktop-label">☰ কালেকশন</span>
        </button>
        <Link className="wordmark" href="/">
          AURELIAN
        </Link>
        <nav>
          <button
            onClick={() => search.current.showModal()}
            aria-label="পণ্য খুঁজুন"
          >
            <Search aria-hidden="true" /><span className="desktop-label">খুঁজুন</span>
          </button>
          <button className="bag-trigger" aria-label={`ব্যাগ (${count})`} onClick={() => setOpen(true)}>
            <ShoppingBag aria-hidden="true" /><span className="desktop-label">ব্যাগ ({count})</span>
            {count > 0 && <span aria-hidden="true" className="bag-badge">{count > 99 ? "99+" : count.toLocaleString("bn-BD")}</span>}
          </button>
        </nav>
      </header>
      <nav className="department-nav" ref={departments} aria-label="কালেকশনসমূহ">
        {Object.entries(collections).map(([id, label]) => (
          <Link key={id} href={"/collections/" + id} aria-current={path === "/collections/" + id ? "page" : undefined}>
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
