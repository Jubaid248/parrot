import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Try one question free",
  description:
    "Answer one IELTS Speaking or interview question out loud and get quick feedback from Tota. No sign-in needed.",
  alternates: { canonical: "/try" },
};

export default function TryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
