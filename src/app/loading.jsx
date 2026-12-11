export default function Loading() {
  return (
    <section className="section" aria-busy="true">
      <p role="status">পণ্য লোড হচ্ছে…</p>
      <div className="product-grid">
        {[1, 2, 3, 4].map((k) => (
          <div key={k} className="card-image" />
        ))}
      </div>
    </section>
  );
}
