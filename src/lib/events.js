export function track(name, product, quantity = 1) {
  if (process.env.NEXT_PUBLIC_ENABLE_TRACKING !== "true") return;
  const lines = Array.isArray(product) ? product : [{ ...product, quantity }];
  const value = lines.reduce(
    (sum, line) => sum + line.price * line.quantity,
    0,
  );
  const eventId = crypto.randomUUID();
  window.fbq?.(
    "track",
    name,
    {
      currency: "BDT",
      value,
      content_ids: lines.map((i) => i.slug),
      content_type: "product",
    },
    { eventID: eventId },
  );
  window.gtag?.(
    "event",
    {
      ViewContent: "view_item",
      AddToCart: "add_to_cart",
      InitiateCheckout: "begin_checkout",
      PageView: "page_view",
    }[name],
    {
      currency: "BDT",
      value,
      items: lines.map((i) => ({
        item_id: i.slug,
        price: i.price,
        quantity: i.quantity,
      })),
    },
  );
  void fetch("/api/capi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      eventId,
      lines: lines.map(({ slug, quantity }) => ({ slug, quantity })),
    }),
  }).catch(() => {});
}
