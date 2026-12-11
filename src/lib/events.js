import {
  PIXEL_ID,
  metaAllowed,
  cookieValue,
  commerceData,
} from "./meta-policy.mjs";

export function browserAllowsMeta() {
  try {
    return metaAllowed(
      document.cookie,
      navigator.globalPrivacyControl === true || navigator.doNotTrack === "1",
    );
  } catch {
    return false;
  }
}

function pixel(name, params, id) {
  if (!window.fbq) {
    const queue = function (...args) {
      if (queue.callMethod) queue.callMethod(...args);
      else queue.queue.push(args);
    };
    queue.push = queue;
    // Next navigation is measured explicitly with a shared CAPI event ID.
    queue.disablePushState = true;
    queue.loaded = true;
    queue.version = "2.0";
    queue.queue = [];
    window.fbq = window._fbq = queue;
    queue("init", PIXEL_ID);
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(script);
  }
  window.fbq("track", name, params, { eventID: id });
}

let visit;
function seenOnVisit(name, key) {
  const path = location.pathname + location.search;
  if (!visit || visit.path !== path) {
    let previous;
    if (
      !visit &&
      performance.getEntriesByType("navigation")[0]?.type === "reload"
    ) {
      try {
        previous = JSON.parse(sessionStorage.getItem("meta_visit"));
      } catch {}
    }
    visit = previous?.path === path ? previous : { path, seen: [] };
  }
  if (name === "AddToCart") return false;
  const action = name + "|" + key;
  if (visit.seen.includes(action)) return true;
  visit.seen.push(action);
  try {
    sessionStorage.setItem("meta_visit", JSON.stringify(visit));
  } catch {}
  return false;
}

function rememberClick() {
  const click = new URL(location.href).searchParams.get("fbclid");
  if (
    click &&
    /^[A-Za-z0-9_.-]{1,500}$/.test(click) &&
    !cookieValue(document.cookie, "_fbc")?.endsWith("." + click)
  ) {
    document.cookie =
      "_fbc=fb.1." +
      Date.now() +
      "." +
      click +
      "; Path=/; Max-Age=7776000; SameSite=Lax" +
      (location.protocol === "https:" ? "; Secure" : "");
  }
}

// On a first visit, let the Pixel write its real browser cookie before CAPI reads it.
function waitForBrowserId() {
  if (
    cookieValue(document.cookie, "_fbp") ||
    cookieValue(document.cookie, "_fbc")
  )
    return;
  return new Promise((resolve) => {
    const finish = () => {
      clearInterval(poll);
      clearTimeout(deadline);
      window.removeEventListener("pagehide", finish);
      resolve();
    };
    const poll = setInterval(() => {
      if (!browserAllowsMeta() || cookieValue(document.cookie, "_fbp"))
        finish();
    }, 100);
    const deadline = setTimeout(finish, 1000);
    window.addEventListener("pagehide", finish, { once: true });
  });
}

async function postEvent(body) {
  try {
    const waiting = waitForBrowserId();
    if (waiting) await waiting;
  } catch {
    /* Cookies and DOM events can be unavailable. */
  }
  for (let attempt = 0; attempt < 2 && browserAllowsMeta(); attempt++) {
    try {
      const res = await fetch("/api/capi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      });
      if (res.ok || res.status < 500) return;
    } catch {
      /* Retry the same event ID once. */
    }
    if (!attempt) await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
export function track(name, product, quantity = 1) {
  if (process.env.NEXT_PUBLIC_ENABLE_TRACKING !== "true") return;
  const lines = Array.isArray(product) ? product : [{ ...product, quantity }];
  if (seenOnVisit(name, lines.map((i) => i.slug + "/" + i.quantity).join(",")))
    return;
  const data = commerceData(lines);
  if (browserAllowsMeta()) {
    try {
      const eventId = crypto.randomUUID();
      try {
        rememberClick();
      } catch {
        /* Attribution cookies are optional. */
      }
      try {
        pixel(name, name === "PageView" ? {} : data, eventId);
      } catch {
        /* CAPI can still deliver. */
      }
      void postEvent(
        JSON.stringify({
          name,
          eventId,
          path: location.pathname,
          time: Math.floor(Date.now() / 1000),
          lines: lines.map(({ slug, quantity, price }) => ({
            slug,
            quantity,
            price,
          })),
        }),
      );
    } catch {
      /* Browser tracking must not interrupt the shopping action. */
    }
  }
  try {
    window.gtag?.(
      "event",
      {
        ViewContent: "view_item",
        AddToCart: "add_to_cart",
        InitiateCheckout: "begin_checkout",
        PageView: "page_view",
      }[name],
      {
        currency: "BDT",
        value: data.value,
        items: lines.map((i) => ({
          item_id: i.slug,
          price: i.price,
          quantity: i.quantity,
        })),
      },
    );
  } catch {}
}
let lastPurchase;
export function trackAcceptedPurchase(receipt, lines) {
  if (process.env.NEXT_PUBLIC_ENABLE_TRACKING !== "true") return;
  const key = "purchase:" + receipt.reference;
  if (lastPurchase === key) return;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {}
  lastPurchase = key;
  try {
    if (browserAllowsMeta())
      pixel("Purchase", commerceData(lines, receipt.total), receipt.reference);
  } catch {}
  window.gtag?.("event", "purchase", {
    items: lines.map(i=>({item_id:i.slug,price:i.price,quantity:i.quantity})),
    transaction_id: receipt.reference,
    value: receipt.total,
    currency: "BDT",
  });
}
