export const collections = {
  "kids-party-dress": "পার্টি সেট",
  "kids-koti-panjabi": "কোটি পাঞ্জাবি সেট",
  "exclusive-panjabi": "এক্সক্লুসিভ পাঞ্জাবি",
  "mens-panjabi": "পুরুষদের পাঞ্জাবি",
  watches: "ঘড়ি",
};
const categoryIds = {
  "Kids Party Dress": "kids-party-dress",
  "Kids Panjabi Set": "kids-koti-panjabi",
  "Kids Koti Panjabi Set": "kids-koti-panjabi",
  "Exclusive Panjabi": "exclusive-panjabi",
  Panjabi: "mens-panjabi",
  Watch: "watches",
};
export function productFromEntry({ sys, fields: f }, now = Date.now()) {
  const category = categoryIds[f.category] || "other";
  const regular =
    Number.isSafeInteger(f.regularPrice) && f.regularPrice > 0
      ? f.regularPrice
      : 0;
  const active = !f.offerEndsAt || Date.parse(f.offerEndsAt) > now;
  const price =
    active &&
    Number.isSafeInteger(f.salePrice) &&
    f.salePrice > 0 &&
    f.salePrice < regular
      ? f.salePrice
      : regular;
  const stock = f.stockInfo || {};
  const sizes = Object.keys(stock)
    .filter(
      (k) =>
        k !== "default" &&
        (!category.startsWith("kids-") || /^[1-9] Yrs$/.test(k)),
    )
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const variants = Object.fromEntries(
    (sizes.length ? sizes : ["default"]).map((k) => [
      k,
      category.startsWith("kids-") &&
      k !== "default" &&
      regular &&
      Number.isSafeInteger(stock[k])
        ? Math.max(0, stock[k])
        : 0,
    ]),
  );
  const photos = [f.image, ...(Array.isArray(f.gallery) ? f.gallery : [])]
    .map((a) => a?.fields?.file?.url)
    .filter(
      (url) =>
        typeof url === "string" &&
        /^(https:)?\/\/images\.ctfassets\.net\//.test(url),
    )
    .map((url) => (url.startsWith("//") ? "https:" + url : url));
  const description = (f.description?.content || [])
    .map((p) => p.content?.map((n) => n.value || "").join(""))
    .filter(Boolean)
    .join("\n");
  return {
    id: sys.id,
    slug: f.slug,
    title: f.title,
    category,
    offerEndsAt: active && price < regular ? f.offerEndsAt || null : null,
    regular,
    price,
    sizes,
    variants,
    available: Object.values(variants).some((n) => n > 0),
    photos: [...new Set(photos)],
    description,
    updated: sys.updatedAt,
    created: sys.createdAt,
  };
}
export const money = (value) => "৳" + Number(value).toLocaleString("bn-BD");

export const sizeLabel = (key) =>
  /^\d+ Yrs$/.test(key)
    ? parseInt(key, 10).toLocaleString("bn-BD") + " বছর"
    : key === "default"
      ? "ফ্রি সাইজ"
      : key;
