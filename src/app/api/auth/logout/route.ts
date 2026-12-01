import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "../../../lib/security.server";
import { revokeAccountSessions } from "../../../lib/store.server";

export async function POST(request: NextRequest) {
  const token = request.cookies.get("kinlive_session")?.value;
  if (token) {
    const session = await verifySession(token);
    if (session?.sub) revokeAccountSessions(String(session.sub));
  }
  const response = NextResponse.json({ success: true });
  response.cookies.set("kinlive_session", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
