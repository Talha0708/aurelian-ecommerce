"use client";
import {
  createContext,
  useContext,
  useSyncExternalStore,
  useState,
} from "react";
const Cart = createContext(null),
  key = "aurelian_cart";
let raw,
  items = [];
const empty = [];
function snapshot() {
  const value = localStorage.getItem(key);
  if (value !== raw) {
    raw = value;
    try {
      items = JSON.parse(value || "[]")
        .filter((i) => i.slug && i.quantity > 0)
        .map((i) => ({
          ...i,
          size: i.size || i.selectedSize || "default",
          image: i.image || i.images?.[0],
          max: i.max ?? i.stockInfo?.[i.selectedSize || "default"] ?? 0,
        }));
    } catch {
      items = [];
    }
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
  localStorage.setItem(key, JSON.stringify(next));
  window.dispatchEvent(new Event("bag"));
}
export function CartProvider({ children }) {
  const lines = useSyncExternalStore(subscribe, snapshot, () => empty),
    [open, setOpen] = useState(false);
  function add(p, size, quantity, direct = false) {
    const max = p.variants[size] || 0;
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
      if (quantity > max) return false;
      sessionStorage.setItem("aurelian_direct", JSON.stringify([line]));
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
    <Cart.Provider value={{ lines, open, setOpen, add, change, complete }}>
      {children}
    </Cart.Provider>
  );
}
export const useCart = () => useContext(Cart);
