"use client";
import {
  createContext,
  useContext,
  useSyncExternalStore,
  useState,
} from "react";
import { readLines, sessionValue, applyPrices } from "../lib/cart.mjs";
const Cart = createContext(null),
  key = "aurelian_cart";
let memoryOnly = false;
let raw,
  items = [];
const empty = [];
function snapshot() {
  if (memoryOnly) return items;
  let value;
  try {
    value = localStorage.getItem(key);
  } catch {
    return items;
  }
  if (value !== raw) {
    raw = value;
    items = readLines(value);
  }
  return items;
}
function subscribe(cb) {
  window.addEventListener("storage", cb);
  window.addEventListener("bag", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("bag", cb);
  };
}
function save(next) {
  items = next;
  try {
    raw = JSON.stringify(next);
    localStorage.setItem(key, raw);
  } catch {
    memoryOnly = true;
  }
  window.dispatchEvent(new Event("bag"));
}
export function CartProvider({ children }) {
  const lines = useSyncExternalStore(subscribe, snapshot, () => empty),
    [open, setOpen] = useState(false);
  function add(p, size, quantity, direct = false) {
    const max = p.variants[size] || 0;
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > max) return false;
    const line = {
      slug: p.slug,
      title: p.title,
      size,
      price: p.price,
      image: p.photos[0],
      quantity,
      max,
    };
    if (direct) {
      sessionValue("aurelian_direct", JSON.stringify([line]));
      return true;
    }
    const current = snapshot(),
      match = current.find((i) => i.slug === p.slug && i.size === size);
    if (quantity + (match?.quantity || 0) > max) return false;
    save(
      match
        ? current.map((i) =>
            i === match ? { ...line, quantity: i.quantity + quantity } : i,
          )
        : [...current, line],
    );
    setOpen(true);
    return true;
  }
  function change(line, quantity) {
    if (quantity > line.max) return;
    save(
      snapshot().flatMap((i) =>
        i.slug === line.slug && i.size === line.size
          ? quantity
            ? [{ ...i, quantity }]
            : []
          : [i],
      ),
    );
  }
  function refreshPrices(prices) {
    save(applyPrices(snapshot(), prices));
  }
  function complete(ordered) {
    save(
      snapshot().flatMap((i) => {
        const line = ordered.find(
          (x) => x.slug === i.slug && x.size === i.size,
        );
        return !line
          ? [i]
          : i.quantity > line.quantity
            ? [{ ...i, quantity: i.quantity - line.quantity }]
            : [];
      }),
    );
  }
  return (
    <Cart.Provider
      value={{ lines, open, setOpen, add, change, complete, refreshPrices }}
    >
      {children}
    </Cart.Provider>
  );
}
export const useCart = () => useContext(Cart);
