"use client";
export default function ErrorBoundary({ reset }) {
  return (
    <section className="section">
      <h1>এই মুহূর্তে পণ্য লোড করা যাচ্ছে না</h1>
      <p>কিছুক্ষণ পর আবার চেষ্টা করুন।</p>
      <button className="button" onClick={reset}>
        আবার চেষ্টা করুন
      </button>
    </section>
  );
}
