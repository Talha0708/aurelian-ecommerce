"use client";
export default function MetaPreferences() {
  function choose(choice) {
    document.cookie =
      "aurelian_marketing=" +
      choice +
      "; Path=/; Max-Age=31536000; SameSite=Lax" +
      (location.protocol === "https:" ? "; Secure" : "");
    if (choice === "denied") window.fbq?.("consent", "revoke");
    try {
      sessionStorage.removeItem("meta_visit");
    } catch {}
    location.reload();
  }
  return (
    <div aria-label="Meta advertising preferences">
      <button type="button" onClick={() => choose("granted")}>
        Allow Meta advertising cookies
      </button>
      {" · "}
      <button type="button" onClick={() => choose("denied")}>
        Decline Meta advertising cookies
      </button>
    </div>
  );
}
