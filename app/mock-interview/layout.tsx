import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mock job interview",
  description:
    "Practice a job interview out loud with questions written from your resume and the job description. Your first one is free, with no sign-in.",
  alternates: { canonical: "/mock-interview" },
};

export default function MockInterviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
