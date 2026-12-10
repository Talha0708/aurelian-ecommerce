"use client";
import { useEffect, useState } from "react";

export default function FardinSupport() {
  const [footerVisible, setFooterVisible] = useState(false);
  useEffect(() => {
    const footer = document.getElementById("site-footer");
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => setFooterVisible(entry.isIntersecting));
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);
  return (
    <a
      className="fardin"
      data-footer-visible={footerVisible}
      target="_blank"
      rel="noopener noreferrer"
      href={
        "https://wa.me/8801987573397?text=" +
        encodeURIComponent("হ্যালো ফারদিন, অর্ডার করতে সাহায্য চাই।")
      }
      aria-label="ফারদিন আহমেদ অপূর্বের সঙ্গে হোয়াটসঅ্যাপে যোগাযোগ করুন"
    >
      <span className="fardin-avatar" aria-hidden="true" />
      <span>
        <strong>ফারদিনের সাহায্য নিন</strong>
        <small>WhatsApp-এ চ্যাট করুন</small>
      </span>
      <svg
        className="wa-mark"
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <path d="M20.5 11.5a8.5 8.5 0 0 1-12.7 7.4L3 20.5l1.5-4.9a8.5 8.5 0 1 1 16-4.1Z" />
        <path
          d="M8 7.6c-.7 2.9 3.1 7.3 6.8 8l1.4-1.9-2.2-1.3-1.1.9a8 8 0 0 1-3-3.1l.7-1.1-1.2-2.2Z"
          fill="currentColor"
          stroke="none"
        />
      </svg>
    </a>
  );
}
