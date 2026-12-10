export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/checkout", "/api/"] },
    sitemap: new URL(
      "/sitemap.xml",
      process.env.SITE_URL || "https://aurelian-ecommerce.vercel.app",
    ).href,
  };
}
