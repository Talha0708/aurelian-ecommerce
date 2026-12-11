import districts from "./bd-areas.json" with { type: "json" };
export { districts };
// District/upazila names: nuhil/bangladesh-geocode (see bd-areas.LICENSE).
const norm = (s) => (typeof s === "string" ? s.trim().toLowerCase() : "");
export const districtFor = (value) =>
  districts.find(([en, bn]) => [norm(en), norm(bn)].includes(norm(value)));
export function areaMatches(area, thana) {
  const matches = (pair) => pair.some((name) => norm(name) === norm(thana));
  if (area[2].some(matches)) return true;
  // The source lists upazilas; metropolitan police stations can also be typed.
  if (districts.some((d) => d[2].some(matches))) return false;
  return (
    [
      "Dhaka",
      "Chattogram",
      "Chittagong",
      "Rajshahi",
      "Khulna",
      "Barisal",
      "Barishal",
      "Sylhet",
      "Rangpur",
      "Gazipur",
      "Mymensingh",
    ].includes(area[0]) && /^[\p{L}\p{M}\s.'’-]{2,80}$/u.test(thana.trim())
  );
}
export function localPhone(value) {
  if (typeof value !== "string") return "";
  const digits = value
    .replace(/[০-৯]/g, (c) => String(c.charCodeAt(0) - 0x09e6))
    .replace(/[\s()-]/g, "")
    .replace(/^\+?880/, "0");
  return /^01[3-9]\d{8}$/.test(digits) ? digits : "";
}
