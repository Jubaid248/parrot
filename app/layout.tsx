import type { Metadata } from "next";
import { SessionProvider } from "next-auth/react";
import "./globals.css";
import SiteFooter from "@/components/SiteFooter";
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

          <SiteFooter />
        </SessionProvider>
        <SiteAnalytics />
      </body>
    </html>
  );
}
