import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "../../../lib/security.server";
import { getStreamConfig, saveStreamConfig } from "../../../lib/stream.server";

export async function GET(request: NextRequest) {
  const token = request.cookies.get("kinlive_session")?.value;
  if (!token) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  const session = await verifySession(token);
  if (!session || session.role !== "superadmin") return NextResponse.json({ error: "Accès superadministrateur requis." }, { status: 403 });
  const config = getStreamConfig();
  return NextResponse.json({ accountId: config.accountId, configured: Boolean(config.apiToken), configuredAt: config.configuredAt });
}

export async function PUT(request: NextRequest) {
  const token = request.cookies.get("kinlive_session")?.value;
  if (!token) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  const session = await verifySession(token);
  if (!session || session.role !== "superadmin") return NextResponse.json({ error: "Accès superadministrateur requis." }, { status: 403 });
  const body = await request.json();
  const accountId = String(body.accountId ?? "").trim();
  const apiToken = String(body.apiToken ?? "").trim();
  if (!accountId || !apiToken) return NextResponse.json({ error: "Cloudflare Account ID et API Token sont requis." }, { status: 400 });
  saveStreamConfig({ accountId, apiToken });
  return NextResponse.json({ success: true });
}
