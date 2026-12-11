"use client";
import { useRef, useEffect } from "react";
export default function Filters({ children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("focus") !== "search") return;
    if (matchMedia("(max-width:700px)").matches) {
      ref.current.showModal();
      ref.current.querySelector("input[type=search]")?.focus();
    } else
      document.querySelector(".desktop-filters input[type=search]")?.focus();
  }, []);
  return (
    <>
      <button
        className="outline filter-trigger"
        onClick={() => ref.current.showModal()}
      >
        খুঁজুন ও বাছাই করুন
      </button>
      <dialog aria-label="পণ্য ফিল্টার" ref={ref} className="drawer filter-dialog">
        <button
          className="close"
          aria-label="Close filters"
          onClick={() => ref.current.close()}
        >
          ×
        </button>
        <h2>পছন্দ অনুযায়ী বাছাই করুন</h2>
        {children}
      </dialog>
      <div className="desktop-filters">{children}</div>
    </>
  );
}
