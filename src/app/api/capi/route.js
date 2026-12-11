import { requestAllowsMeta, sendMeta } from "../../../lib/meta.js";
import { permit } from "../../../lib/requests.js";
import { commerceData } from "../../../lib/meta-policy.mjs";

export async function POST(req) {
  if (!requestAllowsMeta(req)) return new Response(null, { status: 204, headers: {"X-Meta-Delivery":"skipped","Cache-Control":"no-store"} });
  if (!permit(req, 90)) return new Response(null, { status: 429 });
  try {
    const raw = await req.text();
    if (raw.length > 16000) return new Response(null, { status: 413 });
    const { name, eventId, path, time, lines } = JSON.parse(raw);
    const now = Math.floor(Date.now() / 1000);
    if (
      !["PageView", "ViewContent", "AddToCart", "InitiateCheckout"].includes(
        name,
      ) ||
      !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(eventId) ||
      typeof path !== "string" ||
      !/^\/(?!\/)[\w%./~-]{0,800}$/.test(path) ||
      !Number.isInteger(time) ||
      time < now - 3600 ||
      time > now + 60 ||
      !Array.isArray(lines) ||
      lines.length > 30 ||
      (name === "PageView" ? lines.length !== 0 : !lines.length) ||
      lines.some(
        (i) =>
          typeof i?.slug !== "string" ||
          !/^[\p{L}\p{N}_-]{1,200}$/u.test(i.slug) ||
          !Number.isSafeInteger(i.price) ||
          i.price < 0 ||
          !Number.isSafeInteger(i.quantity) ||
          i.quantity < 1,
      )
    )
      return new Response(null, { status: 400 });
    const data = commerceData(lines);
    if (!Number.isSafeInteger(data.value))
      return new Response(null, { status: 400 });
    const result = await sendMeta(
      name,
      eventId,
      data.value,
      data.content_ids,
      req,
      { path, time, contents: data.contents },
    );
    return new Response(null, { headers: {"X-Meta-Delivery":result,"Cache-Control":"no-store"}, status: result === "accepted" ? 204 : 502 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
