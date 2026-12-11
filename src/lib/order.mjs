import { shippingRates } from "./shipping.mjs";
import { districtFor, areaMatches, localPhone } from "./address.mjs";
import { canonicalSize } from "./cart.mjs";
function invalid(field, message) {
  throw Object.assign(new Error(message), { field });
}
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
  } = body || {};
  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.length > 100 ||
    !/\p{L}/u.test(name)
  )
    invalid("name", "পুরো নাম লিখুন।");
  const number = localPhone(phone);
  if (!number) invalid("phone", "সঠিক মোবাইল নম্বর লিখুন।");
  const area = districtFor(district);
  if (!area) invalid("district", "জেলার নাম নির্বাচন করুন।");
  if (typeof thana !== "string" || !areaMatches(area, thana))
    invalid("thana", "থানা বা উপজেলা নির্বাচন করুন।");
  if (
    typeof zone !== "string" ||
    !Object.hasOwn(shippingRates, zone) ||
    (zone === "dhaka" &&
      (area[0] !== "Dhaka" ||
        area[2].some((pair) =>
          pair.some((s) => s.toLowerCase() === thana.trim().toLowerCase()),
        )))
  )
    invalid("zone", "সঠিক ডেলিভারি এলাকা নির্বাচন করুন।");
  if (
    typeof address !== "string" ||
    address.trim().length < 8 ||
    address.length > 500
  )
    invalid("address", "সম্পূর্ণ ঠিকানা লিখুন।");
  if (typeof note !== "string" || note.length > 500)
    invalid("note", "নির্দেশনা ৫০০ অক্ষরের মধ্যে লিখুন।");
  if (!Array.isArray(lines) || !lines.length || lines.length > 30)
    invalid("lines", "ব্যাগের পণ্য যাচাই করুন।");
  const grouped = new Map();
  for (const line of lines) {
    const p = products.find((p) => p.slug === line?.slug);
    const size = canonicalSize(line?.size),
      qty = line?.quantity;
    if (!p || !Object.hasOwn(p.variants, size))
      invalid("lines", "পণ্য ও নির্বাচিত সাইজ যাচাই করুন।");
    if (
      !Number.isSafeInteger(p.price) ||
      p.price <= 0 ||
      !Number.isSafeInteger(p.regular) ||
      p.price > p.regular
    )
      invalid("lines", "পণ্যের মূল্য পরিবর্তন হয়েছে।");
    if (!Number.isSafeInteger(qty) || qty < 1)
      invalid("lines", "সঠিক পরিমাণ নির্বাচন করুন।");
    const key = JSON.stringify([p.id, size]),
      quantity = (grouped.get(key)?.quantity || 0) + qty;
    if (!Number.isSafeInteger(quantity) || quantity > p.variants[size])
      invalid("lines", "নির্বাচিত সাইজের পর্যাপ্ত স্টক নেই।");
    grouped.set(key, {
      id: p.id,
      slug: p.slug,
      title: p.title,
      size,
      quantity,
      price: p.price,
      stock: p.variants[size],
    });
  }
  const items = [...grouped.values()],
    shipping = shippingRates[zone];
  const total = shipping + items.reduce((n, i) => n + i.price * i.quantity, 0);
  if (!Number.isSafeInteger(total)) invalid("lines", "পণ্যের মূল্য যাচাই করুন।");
  return {
    name: name.trim(),
    phone: number,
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
