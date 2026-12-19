import { NextResponse } from "next/server";
import { currentPractitioner } from "@/lib/auth";
import { realTestAccess } from "@/lib/billing/credits";
import { ieltsTestHistory } from "@/lib/store";

/** The IELTS tests this user (or guest) has taken, newest first, and what a real test costs them. */
export async function GET() {
  try {
    const who = await currentPractitioner();
    const signedIn = Boolean(who && !who.isGuest);
    const [attempts, realTest] = await Promise.all([
      who ? ieltsTestHistory(who.userId) : [],
      // Null until they sign in: the free real test belongs to an account
      who && signedIn ? realTestAccess(who.userId) : null,
    ]);
    return NextResponse.json({ signedIn, attempts, realTest });
  } catch (error) {
    console.error("[/api/ielts/tests] Error:", error);
    return NextResponse.json({ error: "Couldn't load your practice tests." }, { status: 500 });
  }
}
