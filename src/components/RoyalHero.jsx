import Image from "next/image";
import Link from "next/link";

export default function RoyalHero() {
  return (
    <section className="royal-cover" aria-label="শিশুদের পোশাকের কালেকশন">
      <h1 className="sr-only">শিশুদের পাঞ্জাবি ও পার্টি কালেকশন</h1>
      <Link href="#outfits" aria-label="শিশুদের কালেকশন দেখুন">
        <Image src="/aurelian-veranda.webp" width={2006} height={784} sizes="100vw" preload alt="অরেলিয়ানের বারান্দায় পাঞ্জাবি ও পার্টি সেট পরা দুই শিশু" />
      </Link>
    </section>
  );
}
