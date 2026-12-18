import { NextResponse } from "next/server";
import { currentPractitioner } from "@/lib/auth";
import { ieltsTestHistory } from "@/lib/store";

/** Which numbered IELTS tests this user (or guest) has taken, newest attempt first. */
export async function GET() {
  try {
    const who = await currentPractitioner();
    return NextResponse.json({
      signedIn: Boolean(who && !who.isGuest),
      attempts: who ? await ieltsTestHistory(who.userId) : [],
    });
  } catch (error) {
    console.error("[/api/ielts/tests] Error:", error);
    return NextResponse.json({ error: "Couldn't load your practice tests." }, { status: 500 });
  }
}
