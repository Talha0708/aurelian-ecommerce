import localFont from "next/font/local";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/dm-sans";
import Script from "next/script";
import ClientWrapper from "../components/ClientWrapper";
import Footer from "../components/Footer";
import AnnouncementBar from "../components/AnnouncementBar";
import { readCampaign } from "../lib/contentful";
import "./globals.css";
const bengali=localFont({src:"../../node_modules/@fontsource-variable/noto-sans-bengali/files/noto-sans-bengali-bengali-wght-normal.woff2",weight:"100 900",display:"swap",variable:"--font-bengali",adjustFontFallback:false});
export const metadata = {
  metadataBase: new URL(
    process.env.SITE_URL || "https://aurelian-ecommerce.vercel.app",
  ),
  title: {
    default: "AURELIAN | The Little Royals Collection",
    template: "%s | AURELIAN",
  },
  description:
    "Occasionwear for little gentlemen, premium Panjabis and timepieces in Bangladesh.",
  openGraph: { images: ["/opengraph-image.jpg"] },
};
export default async function RootLayout({ children }) {
  const ga = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || "G-B3DYEV4SQ0";
  const headlines = await readCampaign("announcementBar", "headlines");
  return (
    <html lang="bn" className={bengali.variable}>
      <body>
        {process.env.NEXT_PUBLIC_ENABLE_TRACKING === "true" && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga)}`} />
            <Script id="analytics">{`window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config',${JSON.stringify(ga).replace(/</g,'\\u003c')},{send_page_view:false});`}</Script>
          </>
        )}
        <AnnouncementBar headlines={headlines} />
        <ClientWrapper>{children}</ClientWrapper>
        <Footer />
      </body>
    </html>
  );
}
