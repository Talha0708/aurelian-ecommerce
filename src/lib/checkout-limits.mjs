import { isIP } from "node:net";
import { createHmac, randomBytes } from "node:crypto";
import { allowedOrigin } from "./requests.js";

const minute = 60_000;
const uuid =
  /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
export function checkoutBusy() {
  return {
    status: 503,
    retryAfter: 60,
    body: {
      code: "checkout_busy",
      error: "অর্ডার সেবা এখন ব্যস্ত। এক মিনিট পরে আবার চেষ্টা করুন।",
    },
  };
}

// One instance-local budget per identity. No phone numbers or addresses in map keys.
export function createCheckoutLimiter({
  now = Date.now,
  vercel = process.env.VERCEL === "1",
} = {}) {
  const buckets = new Map();
  const secret = randomBytes(32);
  const digest = (s) => createHmac("sha256", secret).update(s).digest("hex");
  return function check(request, phone) {
    if (!allowedOrigin(request))
      return {
        status: 403,
        body: {
          code: "origin_denied",
          error:
            "এই ঠিকানা থেকে অর্ডার করা যাচ্ছে না। ওয়েবসাইটের চেকআউট ব্যবহার করুন।",
        },
      };
    let ip;
    if (vercel) {
      const value =
        request.headers.get("x-vercel-forwarded-for") ??
        request.headers.get("x-forwarded-for");
      if (isIP(value || "") === 4) ip = value;
      if (isIP(value || "") === 6 && !value.includes("%"))
        ip = new URL("http://[" + value + "]").hostname;
    } else {
      const host = new URL(request.url).hostname;
      if (["localhost", "127.0.0.1", "[::1]"].includes(host)) ip = "loopback";
    }
    if (!ip)
      return {
        status: 503,
        body: {
          code: "checkout_network_unavailable",
          error: "অর্ডার সেবার সংযোগ যাচাই করা যাচ্ছে না। কিছুক্ষণ পরে চেষ্টা করুন।",
        },
      };

    const session = request.headers.get("x-checkout-session");
    const hasSession = uuid.test(session || "");
    const scope = phone ? "delivery" : "request";
    const window = phone ? 10 * minute : minute;
    const personal = phone ? 5 : 20;
    // A shared network can serve the required 100 buyers, including one re-quote each.
    const rules = [["network", ip, phone ? 100 : 200]];
    if (hasSession) rules.push(["session", session.toLowerCase(), personal]);
    else rules.push(["legacy_network", ip, personal]);
    if (phone) rules.push(["phone", phone, personal]);

    const time = now();
    const charges = [];
    let rejection;
    for (const [kind, identity, limit] of rules) {
      const key = scope + ":" + kind + ":" + digest(identity);
      let entry = buckets.get(key);
      if (!entry || time >= entry.until)
        entry = { count: 0, until: time + window };
      if (entry.count >= limit) {
        const retryAfter = Math.ceil((entry.until - time) / 1000);
        if (!rejection || retryAfter > rejection.retryAfter)
          rejection = {
            status: 429,
            retryAfter,
            body: {
              code: scope + "_" + kind + "_limit",
              error:
                "অল্প সময়ে অনেকবার অর্ডারের চেষ্টা হয়েছে। " +
                retryAfter.toLocaleString("bn-BD") +
                " সেকেন্ড পরে আবার চেষ্টা করুন।",
            },
          };
      }
      charges.push([key, entry]);
    }
    if (rejection) return rejection;
    if (buckets.size + charges.length > 10000) {
      for (const [key, entry] of buckets)
        if (entry.until <= time) buckets.delete(key);
      if (
        buckets.size + charges.filter(([key]) => !buckets.has(key)).length >
        10000
      )
        return checkoutBusy();
    }
    for (const [key, entry] of charges) {
      entry.count++;
      buckets.set(key, entry);
    }
    return null;
  };
}
