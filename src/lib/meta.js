export async function sendMeta(name, id, value, ids, request) {
  if (
    process.env.NEXT_PUBLIC_ENABLE_TRACKING !== "true" ||
    !process.env.META_ACCESS_TOKEN ||
    !process.env.META_PIXEL_ID
  )
    return;
  try {
    const res = await fetch(
      "https://graph.facebook.com/" +
        (process.env.META_GRAPH_VERSION || "v25.0") +
        "/" +
        process.env.META_PIXEL_ID +
        "/events",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + process.env.META_ACCESS_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          data: [
            {
              event_name: name,
              event_id: id,
              event_time: Math.floor(Date.now() / 1000),
              action_source: "website",
              event_source_url:
                process.env.SITE_URL || new URL(request.url).origin,
              user_data: {
                client_user_agent: request.headers.get("user-agent"),
                client_ip_address: request.headers
                  .get("x-forwarded-for")
                  ?.split(",")[0],
              },
              custom_data: {
                currency: "BDT",
                value,
                content_ids: ids,
                content_type: "product",
              },
            },
          ],
        }),
        signal: AbortSignal.timeout(3500),
      },
    );
    if (!res.ok) console.warn("Conversion delivery failed", name);
  } catch {
    console.warn("Conversion delivery unavailable", name);
  }
}
