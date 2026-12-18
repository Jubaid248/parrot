import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { GUEST_COOKIE, guestUserId } from "@/lib/config/guest";

// Pages that need a signed-in user. API routes check auth themselves so they
// can answer with JSON instead of a sign-in redirect.
const PROTECTED_PAGES = ["/mock-interview", "/interview", "/report", "/account", "/admin"];
// Guests taking a free IELTS part can open these; the API only gives them their own sessions
const GUEST_PAGES = ["/interview", "/report"];

const isUnder = (pathname: string, pages: string[]) => pages.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  if (req.auth || !isUnder(pathname, PROTECTED_PAGES)) return;
  if (isUnder(pathname, GUEST_PAGES) && guestUserId(req.cookies.get(GUEST_COOKIE)?.value)) return;
  const signIn = new URL("/sign-in", req.nextUrl.origin);
  signIn.searchParams.set("callbackUrl", pathname + search);
  return NextResponse.redirect(signIn);
});

export const config = {
  matcher: ["/mock-interview/:path*", "/interview/:path*", "/report/:path*", "/account/:path*", "/admin/:path*"],
};
