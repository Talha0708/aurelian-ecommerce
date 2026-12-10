"use client";
export default function ErrorBoundary({ reset }) {
  return (
    <section className="section">
      <h1>Collection temporarily unavailable</h1>
      <p>Please try loading the store again.</p>
      <button className="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
