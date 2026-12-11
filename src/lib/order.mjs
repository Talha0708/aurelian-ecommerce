import { shippingRates } from "./shipping.mjs";
export function quote(body, products) {
  const {
    name,
    phone,
    address,
    district,
    thana,
    zone,
    lines,
    note = "",
  } = body;
  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.length > 100 ||
    [district, thana].some(
      (v) => typeof v !== "string" || v.trim().length < 2 || v.length > 80,
    ) ||
    typeof address !== "string" ||
    address.trim().length < 8 ||
    address.length > 500 ||
    typeof note !== "string" ||
    note.length > 500 ||
    typeof phone !== "string" ||
    !/^(?:\+?88)?01[3-9]\d{8}$/.test(phone) ||
    !["dhaka", "outside"].includes(zone)
  )
    throw Error("Check your contact and delivery details.");
  if (!Array.isArray(lines) || !lines.length || lines.length > 30)
    throw Error("Check your bag.");
  const seen = new Set();
  const items = lines.map((line) => {
    const p = products.find((x) => x.slug === line.slug),
      { size, quantity } = line;
    if (
      !p ||
      !Number.isSafeInteger(p.price) ||
      p.price <= 0 ||
      !Number.isSafeInteger(p.regular) ||
      p.price > p.regular ||
      typeof size !== "string" ||
      !Object.hasOwn(p.variants, size) ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > p.variants[size] ||
      seen.has(JSON.stringify([p.id, size]))
    )
      throw Error("A selected item or quantity is unavailable.");
    seen.add(JSON.stringify([p.id, size]));
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      size,
      quantity,
      price: p.price,
      stock: p.variants[size],
    };
  });
  const shipping = shippingRates[zone];
  const total = shipping + items.reduce((n, i) => n + i.price * i.quantity, 0);
  if (!Number.isSafeInteger(total)) throw Error("Invalid order total.");
  return {
    name: name.trim(),
    phone,
    address: address.trim(),
    district: district.trim(),
    thana: thana.trim(),
    zone,
    note,
    items,
    shipping,
    total,
  };
}
