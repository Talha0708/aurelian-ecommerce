import Link from "next/link";
export default function Footer() {
  return (
    <footer id="site-footer">
      <div>
        <strong className="wordmark">AURELIAN</strong>
        <p>সারা দেশে ক্যাশ অন ডেলিভারি</p>
      </div>
      <nav>
        {["shipping", "returns", "faq", "our-story", "privacy", "terms"].map(
          (s) => (
            <Link key={s} href={"/" + s}>
              {({shipping:"ডেলিভারি",returns:"ফেরত নীতি",faq:"সাধারণ প্রশ্ন","our-story":"আমাদের গল্প",privacy:"গোপনীয়তা",terms:"শর্তাবলি"})[s]}
            </Link>
          ),
        )}
        <a href="https://wa.me/8801987573397">হোয়াটসঅ্যাপ সাপোর্ট ↗</a>
      </nav>
      <details className="developer-credit">
        <summary lang="en">Developed by <strong>Talha Belal</strong></summary>
        <div className="developer-contact">
          <a href="https://wa.me/8801987573397">হোয়াটসঅ্যাপে মেসেজ</a>
          <a href="tel:+8801987573397">সরাসরি কল করুন</a>
        </div>
      </details>
    </footer>
  );
}
