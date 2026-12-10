// Per-instance burst protection supplements the database's shared order quota.
const buckets = new Map();
export function permit(request, limit) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return false;
  const key =
    new URL(request.url).pathname +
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
    buckets.set(key, { count: 1, until: now + 60000 });
    return true;
  }
  return ++entry.count <= limit;
}
