export const PIXEL_ID = "1518042049641368";
export function cookieValue(cookies, name) {
  return cookies
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(name + "="))
    ?.slice(name.length + 1);
}
export function metaAllowed(cookies, restricted) {
  const choice = cookieValue(cookies, "aurelian_marketing");
  return (
    process.env.NEXT_PUBLIC_ENABLE_TRACKING === "true" &&
    !restricted &&
    choice !== "denied" &&
    (process.env.NEXT_PUBLIC_META_REQUIRE_CONSENT !== "true" ||
      choice === "granted")
  );
}
export function commerceData(
  lines,
  value = lines.reduce((sum, i) => sum + i.price * i.quantity, 0),
) {
  return {
    currency: "BDT",
    value,
    content_type: "product",
    content_ids: [...new Set(lines.map((i) => i.slug))],
    contents: lines.map((i) => ({
      id: i.slug,
      quantity: i.quantity,
      item_price: i.price,
    })),
  };
}
