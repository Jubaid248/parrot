import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "IELTS Speaking practice tests", template: "%s · Parrot" },
  description:
    "Full IELTS Speaking practice tests with Parts 1, 2 and 3, real timing and an estimated band. Try each part once, free, with no sign-in.",
  alternates: { canonical: "/ielts" },
};

export default function IeltsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
