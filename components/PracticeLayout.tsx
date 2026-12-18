import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { GUEST_COOKIE, guestUserId } from "@/lib/config/guest";

/**
 * Layout for practice and report pages: open to signed-in users and to guests who have
 * started a free interview or IELTS part. The API still checks that the session belongs to them.
 */
export default async function PracticeLayout({ children }: { children: ReactNode }) {
  if (!guestUserId(cookies().get(GUEST_COOKIE)?.value)) {
    const session = await auth();
    if (!session?.user?.id) redirect("/sign-in");
  }
  return children;
}
