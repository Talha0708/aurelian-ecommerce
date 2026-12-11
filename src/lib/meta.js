import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { cookieValue, metaAllowed, PIXEL_ID } from "./meta-policy.mjs";

export function requestAllowsMeta(request) {
  return (
    request.headers.get("x-meta-preference") !== "deny" &&
    metaAllowed(
      request.headers.get("cookie") || "",
      request.headers.get("sec-gpc") === "1" ||
        request.headers.get("dnt") === "1",
    )
  );
}

export async function sendMeta(name, id, value, ids, request, context = {}) {
  if (!requestAllowsMeta(request)) return "skipped";
  const token = process.env.META_ACCESS_TOKEN;
  if (!token) {
    console.warn("Meta CAPI missing server token", name);
    return "unavailable";
  }
  try {
    const cookies = request.headers.get("cookie") || "";
    const user = {
      client_user_agent: request.headers.get("user-agent") || undefined,
    };
    const ip = (
      request.headers.get("x-vercel-forwarded-for") ||
      request.headers.get("x-forwarded-for") ||
      ""
    )
      .split(",")[0]
      .trim();
    if (isIP(ip)) user.client_ip_address = ip;
    for (const [key, pattern] of [
      ["fbp", /^fb\.\d+\.\d{10,13}\.\d{1,30}$/],
      ["fbc", /^fb\.\d+\.\d{10,13}\.[A-Za-z0-9_.-]{1,500}$/],
    ]) {
      const val = cookieValue(cookies, "_" + key);
      if (val && pattern.test(val)) user[key] = val;
    }
    if (
      name === "Purchase" &&
      context.phone &&
      cookieValue(cookies, "aurelian_marketing") === "granted"
    ) {
      // Accepted COD orders ship within Bangladesh. Share only with explicit consent.
      user.country = [createHash("sha256").update("bd").digest("hex")];
      const digits = context.phone.replace(/\D/g, "");
      const phone = digits.startsWith("01") ? "88" + digits : digits;
      if (/^8801[3-9]\d{8}$/.test(phone))
        user.ph = [createHash("sha256").update(phone).digest("hex")];
    }
    const origin = new URL(process.env.SITE_URL || request.url).origin;
    const path = context.path || (name === "Purchase" ? "/checkout" : "/");
    const data = {
      event_name: name,
      event_id: id,
      event_time: context.time || Math.floor(Date.now() / 1000),
      action_source: "website",
      event_source_url: origin + path,
      user_data: user,
    };
    if (name !== "PageView")
      data.custom_data = {
        currency: "BDT",
        value,
        content_type: "product",
        content_ids: [...new Set(ids)],
        contents: context.contents,
      };
    const res = await fetch(
      "https://graph.facebook.com/" +
        (process.env.META_GRAPH_VERSION || "v25.0") +
        "/" +
        PIXEL_ID +
        "/events",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          data: [data],
          test_event_code: process.env.VERCEL_ENV === "production" ? undefined : process.env.META_TEST_EVENT_CODE || undefined,
        }),
        signal: AbortSignal.timeout(3500),
        redirect: "error",
      },
    );
    const receipt = await res.json();
    if (res.ok && !receipt.error && receipt.events_received === 1)
      return "accepted";
    console.warn(
      "Meta CAPI rejected event",
      name,
      res.status,
      Number(receipt.error?.code) || 0,
    );
    return "failed";
  } catch {
    console.warn("Meta CAPI acknowledgement unavailable", name);
    return "failed";
  }
}
