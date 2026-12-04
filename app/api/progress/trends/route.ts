import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { scoreHistoryForUser } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Headline score of each completed session, oldest first, for the progress chart. */
export async function GET() {
  try {
    const user = await requireUser();
    if (!user.ok) return user.response;
    return NextResponse.json({ points: await scoreHistoryForUser(user.value) });
  } catch (error) {
    console.error("[/api/progress/trends] Error:", error);
    return NextResponse.json({ error: "Couldn't load your progress." }, { status: 500 });
  }
}
