import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { practiceProgress } from "@/lib/store";

/** Today's speaking minutes, the day streak and this week's practice days. */
export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    if (!user.ok) return user.response;
    const tz = Number(req.nextUrl.searchParams.get("tz"));
    const offset = Number.isFinite(tz) && Math.abs(tz) <= 14 * 60 ? tz : 0;
    return NextResponse.json(await practiceProgress(user.value, offset));
  } catch (error) {
    console.error("[/api/progress] Error:", error);
    return NextResponse.json({ error: "Couldn't load your progress." }, { status: 500 });
  }
}
