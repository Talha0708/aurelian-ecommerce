import districts from "./bd-areas.json" with { type: "json" };
export { districts };
// District/upazila names: nuhil/bangladesh-geocode (see bd-areas.LICENSE).
const norm = (s) =>
  typeof s === "string" ? s.trim().normalize("NFC").toLowerCase() : "";
const aliases = new Map([
  ["chittagong", "chattogram"],
  ["চিটাগাং", "chattogram"],
  ["comilla", "cumilla"],
]);
export function districtFor(value) {
  const key = norm(value),
    lookup = aliases.get(key) || key;
  return districts.find(
    ([en, bn]) => norm(en) === lookup || norm(bn) === lookup,
  );
}
export const citySuggestions = [
  ["Demra", "ডেমরা"],
  ["Dhanmondi", "ধানমন্ডি"],
];
export function deliveryLocation(district, thana) {
  const area = districtFor(district);
  if (!area) return { review: true };
  const match = ([en, bn]) => [norm(en), norm(bn)].includes(norm(thana));
  const upazila = area[2].some(match);
  if (area[0] !== "Dhaka" || upazila)
    return { zone: "outside", review: !upazila };
  if (citySuggestions.some(match)) return { zone: "dhaka", review: false };
  return { review: true };
}
export function localPhone(value) {
  if (typeof value !== "string" || value.length > 32) return "";
  const digits = value
    .replace(/[০-৯]/g, (c) => String(c.charCodeAt(0) - 0x09e6))
    .replace(/[ ()-]/g, "")
    .replace(/^\+?880/, "0");
  return /^01[3-9]\d{8}$/.test(digits) ? digits : "";
}
