import { listProducts } from "../../../lib/contentful";
import { sendMeta } from "../../../lib/meta";
import { permit } from "../../../lib/requests";
export async function POST(req) {
  if (process.env.NEXT_PUBLIC_ENABLE_TRACKING !== "true")
    return new Response(null, { status: 204 });
  if (!permit(req, 90)) return new Response(null, { status: 429 });
  try {
    const { name, eventId, lines } = await req.json();
    if (
      !["PageView", "ViewContent", "AddToCart", "InitiateCheckout"].includes(
        name,
      ) ||
      !/^[a-f0-9-]{36}$/i.test(eventId) ||
      !Array.isArray(lines) ||
      lines.length > 30 ||
      (!lines.length && name !== "PageView")
    )
      return new Response(null, { status: 400 });
    const products = lines.length ? await listProducts() : [];
    let value = 0;
    for (const i of lines) {
      const p = products.find((p) => p.slug === i.slug);
      if (
        !p ||
        !Number.isInteger(i.quantity) ||
        i.quantity < 1 ||
        i.quantity > 100
      )
        return new Response(null, { status: 400 });
      value += p.price * i.quantity;
    }
    await sendMeta(
      name,
      eventId,
      value,
      lines.map((i) => i.slug),
      req,
    );
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
