import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { requireUser, requireOwnedSession } from "@/lib/auth";
import { getFeedbackReport, setReportShareId } from "@/lib/store";
import { SITE_URL } from "@/lib/site";

type Params = { params: { sessionId: string } };

const shareUrl = (shareId: string) => `${SITE_URL}/s/${shareId}`;

/** Turns on the public scorecard for the owner's report (or returns the existing link). */
export async function POST(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    if (!user.ok) return user.response;
    const owned = await requireOwnedSession(params.sessionId, user.value);
    if (!owned.ok) return owned.response;

    const report = await getFeedbackReport(params.sessionId);
    if (!report) return NextResponse.json({ error: "This session has no report to share yet." }, { status: 409 });
    if (report.shareId) return NextResponse.json({ shareId: report.shareId, url: shareUrl(report.shareId) });

    // 16 URL-safe characters (96 bits): links can't be guessed or listed
    const shareId = randomBytes(12).toString("base64url");
    await setReportShareId(params.sessionId, shareId);
    return NextResponse.json({ shareId, url: shareUrl(shareId) });
  } catch (error) {
    console.error("[/api/report/:sessionId/share POST] Error:", error);
    return NextResponse.json({ error: "Couldn't create a share link." }, { status: 500 });
  }
}

/** Turns sharing off; the old link stops working straight away. */
export async function DELETE(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    if (!user.ok) return user.response;
    const owned = await requireOwnedSession(params.sessionId, user.value);
    if (!owned.ok) return owned.response;

    await setReportShareId(params.sessionId, null);
    return NextResponse.json({ shareId: null });
  } catch (error) {
    console.error("[/api/report/:sessionId/share DELETE] Error:", error);
    return NextResponse.json({ error: "Couldn't stop sharing." }, { status: 500 });
  }
}
