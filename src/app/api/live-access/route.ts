import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { readJson, writeJson } from "../../lib/data.server";
import { addAudit } from "../../lib/store.server";
import { requireProductionSecret } from "../../lib/security.server";

const COOKIE_NAME = "kinlive_live_session";
const SESSION_MS = 10 * 60 * 1000;

type Sale = {
  id: string;
  code: string;
  codeHash?: string;
  eventId: string;
  status: string;
  quantity?: number;
  quantityRemaining?: number;
};

type LiveStream = {
  eventId: string;
  status: "offline" | "live" | "ended" | "error";
  playbackUrl: string;
};

type ViewingSession = {
  id: string;
  saleId: string;
  eventId: string;
  deviceId: string;
  ip: string;
  createdAt: string;
  expiresAt: string;
  lastHeartbeatAt: string;
  revokedAt?: string;
};

function secret() {
  return requireProductionSecret("KINLIVE_LIVE_ACCESS_SECRET") || "development-only-live-access-secret-2026";
}

function normalizeCode(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
}

function signPayload(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function createToken(session: ViewingSession) {
  const payload = Buffer.from(JSON.stringify({
    sid: session.id,
    saleId: session.saleId,
    eventId: session.eventId,
    deviceId: session.deviceId,
    exp: Math.floor(new Date(session.expiresAt).getTime() / 1000),
    nonce: randomBytes(12).toString("base64url"),
  })).toString("base64url");
  return `${payload}.${signPayload(payload)}`;
}

function verifyToken(token: string) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = signPayload(payload);
  const suppliedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (suppliedBuffer.length !== expectedBuffer.length || !timingSafeEqual(suppliedBuffer, expectedBuffer)) return null;
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { sid: string; saleId: string; eventId: string; deviceId: string; exp: number };
    if (value.exp * 1000 <= Date.now()) return null;
    return value;
  } catch {
    return null;
  }
}

function getSessions() {
  return readJson<ViewingSession[]>("live_sessions.json", []);
}

function saveSessions(sessions: ViewingSession[]) {
  writeJson("live_sessions.json", sessions.filter((session) => !session.revokedAt).slice(0, 10000));
}

function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(SESSION_MS / 1000),
  });
}

function getClientIp(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function getPlayback(stream: LiveStream | undefined) {
  return stream?.status === "live" ? stream.playbackUrl : "";
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const code = normalizeCode(String(body.code ?? ""));
  const eventId = String(body.eventId ?? "");
  const deviceId = String(body.deviceId ?? "").trim().slice(0, 128);
  if (!code || !eventId || !deviceId) {
    return NextResponse.json({ valid: false, reason: "Informations d’accès incomplètes." }, { status: 400 });
  }

  const ip = getClientIp(request);
  const now = Date.now();
  const attempts = readJson<Array<{ ip: string; at: number }>>("live_access_attempts.json", []);
  const recent = attempts.filter((attempt) => attempt.ip === ip && attempt.at > now - 10 * 60 * 1000);
  if (recent.length >= 12) {
    addAudit("LIVE_ACCESS_RATE_LIMITED", `Trop de tentatives live depuis ${ip}`, ip);
    return NextResponse.json({ valid: false, reason: "Trop de tentatives. Réessayez dans quelques minutes." }, { status: 429 });
  }

  const sales = readJson<Sale[]>("sales.json", []);
  const hash = createHash("sha256").update(code).digest("hex");
  const ticket = sales.find((sale) => sale.status === "paid" && sale.eventId === eventId && (sale.code === code || sale.codeHash === hash));
  if (!ticket) {
    writeJson("live_access_attempts.json", [...attempts, { ip, at: now }].slice(-5000));
    addAudit("LIVE_ACCESS_DENIED", `Billet refusé pour l'événement ${eventId}`, ip);
    return NextResponse.json({ valid: false, reason: "Billet invalide, annulé ou associé à un autre événement." }, { status: 403 });
  }

  const streams = readJson<LiveStream[]>("lives.json", []);
  const stream = streams.find((item) => item.eventId === eventId);
  const playbackUrl = getPlayback(stream);
  if (!stream || stream.status !== "live" || !playbackUrl) {
    return NextResponse.json({ valid: false, reason: "Ce live n'est pas encore disponible." }, { status: 409 });
  }

  const allSessions = getSessions();
  let session = allSessions.find((item) => item.saleId === ticket.id && item.eventId === eventId && item.deviceId === deviceId && !item.revokedAt && new Date(item.expiresAt).getTime() > now);
  const activeSessions = allSessions.filter((item) => item.saleId === ticket.id && item.eventId === eventId && !item.revokedAt && new Date(item.expiresAt).getTime() > now);
  const quantity = Math.max(1, ticket.quantity ?? ticket.quantityRemaining ?? 1);

  if (!session && activeSessions.length >= quantity) {
    addAudit("LIVE_DEVICE_LIMIT", `Quota appareils atteint pour le billet ${ticket.id}`, ip);
    return NextResponse.json({ valid: false, reason: "Toutes les places de visionnage de ce billet sont déjà actives." }, { status: 409 });
  }

  const expiresAt = new Date(now + SESSION_MS).toISOString();
  if (!session) {
    session = {
      id: randomUUID(), saleId: ticket.id, eventId, deviceId, ip,
      createdAt: new Date(now).toISOString(), expiresAt,
      lastHeartbeatAt: new Date(now).toISOString(),
    };
    saveSessions([...allSessions.filter((item) => new Date(item.expiresAt).getTime() > now), session]);
  } else {
    saveSessions(allSessions.map((item) => item.id === session?.id ? { ...item, expiresAt, lastHeartbeatAt: new Date(now).toISOString(), ip } : item));
  }

  addAudit("LIVE_ACCESS_GRANTED", `Accès live accordé au billet ${ticket.id}`, ip);
  const token = createToken({ ...session, expiresAt });
  const response = NextResponse.json({ valid: true, playbackUrl, expiresIn: SESSION_MS / 1000 });
  setSessionCookie(response, token);
  return response;
}

export async function GET(request: NextRequest) {
  const eventId = request.nextUrl.searchParams.get("eventId") ?? "";
  const deviceId = request.nextUrl.searchParams.get("deviceId") ?? "";
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token || !eventId || !deviceId) return NextResponse.json({ valid: false }, { status: 401 });

  const value = verifyToken(token);
  if (!value || value.eventId !== eventId || value.deviceId !== deviceId) {
    return NextResponse.json({ valid: false, reason: "Session de visionnage expirée ou invalide." }, { status: 401 });
  }

  const allSessions = getSessions();
  const session = allSessions.find((item) => item.id === value.sid && !item.revokedAt && new Date(item.expiresAt).getTime() > Date.now());
  if (!session) return NextResponse.json({ valid: false, reason: "Session de visionnage expirée." }, { status: 401 });

  const streams = readJson<LiveStream[]>("lives.json", []);
  const stream = streams.find((item) => item.eventId === eventId);
  const playbackUrl = getPlayback(stream);
  if (!playbackUrl) return NextResponse.json({ valid: false, reason: "Le live n'est plus disponible." }, { status: 409 });

  const now = Date.now();
  const expiresAt = new Date(now + SESSION_MS).toISOString();
  const updated = allSessions.map((item) => item.id === session.id ? { ...item, expiresAt, lastHeartbeatAt: new Date(now).toISOString() } : item);
  saveSessions(updated);
  const refreshed = createToken({ ...session, expiresAt });
  const response = NextResponse.json({ valid: true, playbackUrl, expiresIn: SESSION_MS / 1000 });
  setSessionCookie(response, refreshed);
  return response;
}

export async function DELETE(request: NextRequest) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (token) {
    const value = verifyToken(token);
    if (value) saveSessions(getSessions().map((session) => session.id === value.sid ? { ...session, revokedAt: new Date().toISOString() } : session));
  }
  const response = NextResponse.json({ success: true });
  response.cookies.set(COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
