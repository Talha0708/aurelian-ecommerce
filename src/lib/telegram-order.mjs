const dhakaTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "Asia/Dhaka",
});

export async function deliverOrder(
  order,
  reference,
  { token, chatId, siteUrl, fetcher = fetch },
) {
  if (!token || !chatId) return "unavailable";
  const text = [
    "AURELIAN",
    "Order reference: " + reference,
    "Order date (Bangladesh time): " + dhakaTime.format(new Date()),
    "Customer: " + order.name,
    "Phone: " + order.phone,
    "District: " + order.district,
    "Thana / Upazila: " + order.thana,
    "Complete delivery address: " + order.address,
    "Delivery zone: " + order.zone,
    ...(order.reviewAddress
      ? [
          "ঠিকানা যাচাই: পাঠানোর আগে গ্রাহকের সঙ্গে এলাকা ও ডেলিভারি চার্জ মিলিয়ে নিন।",
        ]
      : []),
    "",
    ...order.items.flatMap((i) => [
      i.title,
      new URL("/product/" + encodeURIComponent(i.slug), siteUrl).href,
      "Size / age: " + i.size + " | Quantity: " + i.quantity,
      "Unit price: BDT " +
        i.price +
        " | Line subtotal: BDT " +
        i.price * i.quantity,
      "",
    ]),
    "Subtotal: BDT " + (order.total - order.shipping),
    "Delivery charge: BDT " + order.shipping,
    "Total payable: BDT " + order.total,
    "Payment method: Cash on Delivery",
    "Customer notes: " + (order.note || "None"),
  ].join("\n");
  // Keep long receipts in one Telegram delivery, avoiding partially sent orders.
  const form = new FormData();
  form.set("chat_id", chatId);
  const document = text.length > 4096;
  if (document) {
    form.set("caption", "AURELIAN order " + reference);
    form.set(
      "document",
      new Blob([text], { type: "text/plain;charset=utf-8" }),
      reference + ".txt",
    );
  } else {
    form.set("text", text);
    form.set("link_preview_options", JSON.stringify({ is_disabled: true }));
  }
  try {
    const response = await fetcher(
      "https://api.telegram.org/bot" +
        token +
        (document ? "/sendDocument" : "/sendMessage"),
      {
        method: "POST",
        body: form,
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      },
    );
    const data = await response.json();
    if (
      response.ok &&
      data.ok === true &&
      Number.isSafeInteger(data.result?.message_id) &&
      data.result.message_id > 0
    )
      return "accepted";
    if (data.ok === false && response.status >= 400 && response.status < 500)
      return "rejected";
  } catch {
    // Telegram may have delivered the message before its acknowledgement was lost.
  }
  return "unknown";
}
