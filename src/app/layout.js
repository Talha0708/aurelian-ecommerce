import "@fontsource-variable/noto-sans-bengali";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/dm-sans";
import Script from "next/script";
import ClientWrapper from "../components/ClientWrapper";
import Footer from "../components/Footer";
import AnnouncementBar from "../components/AnnouncementBar";
import { readCampaign } from "../lib/contentful";
import "./globals.css";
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
  const headlines = await readCampaign("announcementBar", "headlines");
  return (
    <html lang="bn">
      <body>
        {process.env.NEXT_PUBLIC_ENABLE_TRACKING === "true" && (
          <>
            <Script id="pixel">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};n.queue=[];t=b.createElement(e);t.async=true;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(process.env.META_PIXEL_ID || '1518042049641368').replace(/</g, '\\u003c')});`}</Script>
            <Script src="https://www.googletagmanager.com/gtag/js?id=G-B3DYEV4SQ0" />
            <Script id="analytics">{`window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config','G-B3DYEV4SQ0',{send_page_view:false});`}</Script>
          </>
        )}
        <AnnouncementBar headlines={headlines} />
        <ClientWrapper>{children}</ClientWrapper>
        <Footer />
      </body>
    </html>
  );
}
