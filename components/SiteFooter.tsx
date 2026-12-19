"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SiteFooter() {
  // The interview studio fills the screen, and the footer would be drawn on top of it
  if (usePathname()?.startsWith("/interview/")) return null;
  return (
    <footer className="relative z-10 mx-auto max-w-6xl px-4 py-8 space-y-3 text-xs text-stone-muted">
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <span>© {new Date().getFullYear()} Parrot</span>
        <Link href="/privacy" className="hover:text-ink">Privacy</Link>
        <Link href="/terms" className="hover:text-ink">Terms</Link>
      </div>
      <p className="mx-auto max-w-2xl text-center leading-relaxed">
        IELTS is a registered trademark of the British Council, IDP: IELTS Australia and Cambridge University Press
        &amp; Assessment. Parrot is not affiliated with, approved or endorsed by them, and its band scores are
        practice estimates only.
      </p>
    </footer>
  );
}
