"use client";
import { useEffect, useState } from "react";

export default function SaleCountdown({ deadline, homepage = false }) {
  const [seconds, setSeconds] = useState(null);
  useEffect(() => {
    const end = Date.parse(deadline);
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) clearInterval(interval);
    };
    const interval = setInterval(tick, 1000);
    tick();
    return () => clearInterval(interval);
  }, [deadline]);
  if (seconds === 0) return null;
  const parts = [
    ["দিন", Math.floor(seconds / 86400)],
    ["ঘণ্টা", Math.floor(seconds / 3600) % 24],
    ["মিনিট", Math.floor(seconds / 60) % 60],
    ["সেকেন্ড", seconds % 60],
  ];
  return (
    <div className={homepage ? "sale-clock veranda-clock" : "sale-clock"}>
      <strong>{homepage ? "পরবর্তী অফার শেষ হতে বাকি" : "অফার শেষ হতে বাকি"}</strong>
      <div className="clock-digits" role="timer" aria-label="অফারের বাকি সময়">
        {parts.map(([unit, amount]) => (
          <span key={unit}><b>{seconds === null ? "––" : amount.toLocaleString("bn-BD", { minimumIntegerDigits: 2, useGrouping: false })}</b>{unit}</span>
        ))}
      </div>
    </div>
  );
}

