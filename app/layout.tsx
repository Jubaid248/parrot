import type { Metadata } from "next";
import Link from "next/link";
import { SessionProvider } from "next-auth/react";
import "./globals.css";
import SiteNav from "@/components/SiteNav";
import SiteAnalytics from "@/components/SiteAnalytics";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Parrot — AI Interview & IELTS Speaking Practice",
    template: "%s · Parrot",
  },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: "/",
    title: "Practice out loud. Walk in ready.",
    description: "AI mock interviews and IELTS Speaking practice with feedback in minutes. Free to try.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Practice out loud. Walk in ready.",
    description: "AI mock interviews and IELTS Speaking practice with feedback in minutes. Free to try.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="antialiased text-ink bg-cream min-h-screen relative selection:bg-moss/20 selection:text-moss-deep">
        <SessionProvider>
          {/* Floating Nav */}
          <SiteNav />

          {/* Main Content */}
          <main className="relative z-10">
            {children}
          </main>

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
        </SessionProvider>
        <SiteAnalytics />
      </body>
    </html>
  );
}
