import { shippingRates } from "./shipping.mjs";
import { deliveryLocation, localPhone } from "./address.mjs";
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
  for (const [field, value, max, message] of [
    ["name", name, 100, "আপনার নাম লিখুন।"],
    ["district", district, 80, "জেলার নাম লিখুন।"],
    ["thana", thana, 80, "থানা বা উপজেলার নাম লিখুন।"],
    ["address", address, 500, "ডেলিভারির ঠিকানা লিখুন।"],
    ["note", note, 500, "নির্দেশনা ৫০০ অক্ষরের মধ্যে লিখুন।"],
  ]) {
    if (
      typeof value !== "string" ||
      value.length > max ||
      (field !== "note" && !/[\p{L}\p{N}]/u.test(value))
    )
      invalid(field, message);
    const singleLine =
      field === "address" || field === "note"
        ? value.replace(/[\r\n\t]/g, "")
        : value;
    if (/[\p{Cc}\u202a-\u202e\u2066-\u2069\u2028\u2029]/u.test(singleLine))
      invalid(field, message);
  }
  const number = localPhone(phone);
  if (!number) invalid("phone", "সঠিক মোবাইল নম্বর লিখুন।");
  if (typeof zone !== "string" || !Object.hasOwn(shippingRates, zone))
    invalid("zone", "সঠিক ডেলিভারি এলাকা নির্বাচন করুন।");
  const location = deliveryLocation(district, thana);
  if (location.zone && zone !== location.zone)
    invalid(
      "zone",
      location.zone === "outside"
        ? "এই ঠিকানার জন্য ‘ঢাকার বাইরে’ বেছে নিন।"
        : "এই ঠিকানার জন্য ‘ঢাকার ভিতরে’ বেছে নিন।",
    );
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
    reviewAddress: location.review,
    note,
    items,
    shipping,
    total,
  };
}
