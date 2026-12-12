// Per-instance origin and burst protection.
const buckets = new Map();
export function allowedOrigin(request) {
  const origin = request.headers.get("origin");
  const target = new URL(request.url);
  if (origin && origin !== target.origin) {
    // Next can reconstruct a loopback request using localhost while the browser uses 127.0.0.1.
    // Only accept an alias if the actual Host, scheme, and port also match.
    let source;
    try { source = new URL(origin); } catch { return false; }
    const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
    if (!loopback.has(target.hostname) || !loopback.has(source.hostname) ||
        origin !== source.origin || source.host !== request.headers.get("host") ||
        target.protocol !== source.protocol || target.port !== source.port) return false;
  }
  return true;
}

export function permit(request, limit, windowMs = 60000, scope = "request") {
  if (!allowedOrigin(request)) return false;
  const target = new URL(request.url);
  const key =
    scope + "|" + target.pathname +
    "|" +
    (request.headers.get("x-vercel-forwarded-for") ||
      request.headers.get("x-forwarded-for") ||
      "local");
  const now = Date.now(),
    entry = buckets.get(key);
  if (!entry || entry.until < now) {
    if (buckets.size >= 10000)
      for (const [k, v] of buckets) if (v.until < now) buckets.delete(k);
    if (buckets.size >= 10000) return false;
    buckets.set(key, { count: 1, until: now + windowMs });
    return true;
  }
  return ++entry.count <= limit;
}
