import { NextResponse } from "next/server";
import { currentPractitioner } from "@/lib/auth";
import { guestInterview } from "@/lib/store";

/** Whether this visitor is signed in and, if not, the free interview they've already started or finished. */
export async function GET() {
  try {
    const who = await currentPractitioner();
    const signedIn = Boolean(who && !who.isGuest);
    return NextResponse.json({ signedIn, interview: who?.isGuest ? await guestInterview(who.userId) : null });
  } catch (error) {
    console.error("[/api/guest/interview] Error:", error);
    return NextResponse.json({ error: "Couldn't check your free interview." }, { status: 500 });
  }
}
