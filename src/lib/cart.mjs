export function canonicalSize(value) {
  if (typeof value !== "string") return "";
  const size = value
    .trim()
    .replace(/[০-৯]/g, (c) => String(c.charCodeAt(0) - 0x09e6));
  const age = /^([1-9])\s*(?:Yrs?|Years?|বছর)$/i.exec(size);
  return age ? age[1] + " Yrs" : size;
}
export function readLines(raw) {
  try {
    const rows = JSON.parse(raw || "[]");
    const merged = new Map();
    for (const row of Array.isArray(rows) ? rows : []) {
      if (
        !row ||
        typeof row.slug !== "string" ||
        !row.slug ||
        !Number.isSafeInteger(row.quantity) ||
        row.quantity < 1
      )
        continue;
      const size = canonicalSize(row.size || row.selectedSize || "default");
      const price = Number(row.price ?? row.salePrice ?? row.regularPrice);
      if (!size || !Number.isSafeInteger(price) || price <= 0) continue;
      const key = JSON.stringify([row.slug, size]);
      const line = merged.get(key);
      if (line) line.quantity += row.quantity;
      else {
        const image = row.image || row.images?.[0];
        const max = row.max ?? row.stockInfo?.[size];
        merged.set(key, {
          slug: row.slug,
          title: typeof row.title === "string" ? row.title : row.slug,
          size,
          price,
          quantity: row.quantity,
          image:
            typeof image === "string" &&
            /^https:\/\/images\.ctfassets\.net\//.test(image)
              ? image
              : undefined,
          max: Number.isSafeInteger(max) && max >= 0 ? max : row.quantity,
        });
      }
    }
    return [...merged.values()];
  } catch {
    return [];
  }
}
const fallback = new Map();
const memoryOnly = new Set();
export function sessionValue(key, value) {
  if (value === undefined) {
    if (memoryOnly.has(key)) return fallback.get(key);
    try {
      return sessionStorage.getItem(key) ?? fallback.get(key);
    } catch {
      return fallback.get(key);
    }
  }
  if (value === null) fallback.delete(key);
  else fallback.set(key, value);
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
    memoryOnly.delete(key);
  } catch {
    memoryOnly.add(key);
  }
}

export function applyPrices(lines, prices) {
  return lines.map((line) => {
    const item = prices.find(
      (i) => i.slug === line.slug && i.size === line.size,
    );
    return item ? { ...line, price: item.price, max: item.stock } : line;
  });
}
