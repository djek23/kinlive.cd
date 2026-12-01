import { randomUUID, createCipheriv, createDecipheriv, scryptSync, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireProductionSecret, verifySession } from "../../lib/security.server";
import { addAudit } from "../../lib/store.server";
import { readJson } from "../../lib/data.server";
import { createCloudflareLiveInput, getLiveStreams, saveLiveStreams, type LiveStreamRecord } from "../../lib/stream.server";

type EventRecord = { id: string; title: string; producerId: string };

function secretKey() {
  return scryptSync(requireProductionSecret("KINLIVE_STREAM_KEY") || "development-only-stream-key-2026", "kinlive-stream-salt", 32);
}

export function encryptStreamKey(value: string) {
  const iv = randomBytes(16);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}

export function decryptStreamKey(value: string) {
  const buffer = Buffer.from(value, "base64");
  const iv = buffer.subarray(0, 16);
  const tag = buffer.subarray(16, 32);
  const encrypted = buffer.subarray(32);
  const decipher = createDecipheriv("aes-256-gcm", secretKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

async function getAuthenticated(request: NextRequest) {
  const token = request.cookies.get("kinlive_session")?.value;
  if (!token) return null;
  return verifySession(token);
}

export async function GET(request: NextRequest) {
  const session = await getAuthenticated(request);
  if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  const eventId = request.nextUrl.searchParams.get("eventId") ?? undefined;
  const streams = getLiveStreams();
  const allowed = session.role === "superadmin"
    ? streams
    : streams.filter((stream) => stream.producerId === session.sub);
  return NextResponse.json((eventId ? allowed.filter((stream) => stream.eventId === eventId) : allowed).map((stream) => ({
    ...stream,
    streamKeyEncrypted: undefined,
  })));
}

export async function POST(request: NextRequest) {
  const session = await getAuthenticated(request);
  if (!session || session.role !== "producer") {
    return NextResponse.json({ error: "Compte organisateur requis." }, { status: 403 });
  }
  const body = await request.json();
  const eventId = String(body.eventId ?? "");
  if (!eventId) return NextResponse.json({ error: "Événement requis." }, { status: 400 });

  const events = readJson<EventRecord[]>("events.json", []);
  const event = events.find((item) => item.id === eventId);
  if (!event) return NextResponse.json({ error: "Événement introuvable." }, { status: 404 });
  if (event.producerId !== session.sub) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });

  const existing = getLiveStreams().find((stream) => stream.eventId === eventId);
  if (existing) {
    return NextResponse.json({
      ...existing,
      streamKeyEncrypted: undefined,
      streamKey: decryptStreamKey(existing.streamKeyEncrypted),
    });
  }

  try {
    const created = await createCloudflareLiveInput(event.title, true);
    const now = new Date().toISOString();
    const stream: LiveStreamRecord = {
      id: randomUUID(),
      eventId,
      producerId: String(session.sub),
      providerInputId: created.providerInputId,
      streamKeyEncrypted: encryptStreamKey(created.streamKey),
      rtmpsUrl: created.rtmpsUrl,
      playbackId: created.playbackId,
      playbackUrl: created.playbackUrl,
      status: "offline",
      recordingEnabled: true,
      requireSignedUrls: true,
      createdAt: now,
      updatedAt: now,
    };
    saveLiveStreams([stream, ...getLiveStreams()]);
    addAudit("LIVE_CREATED", `Live Cloudflare créé pour ${event.title}`, request.headers.get("x-forwarded-for") ?? "unknown", String(session.sub));
    return NextResponse.json({ ...stream, streamKeyEncrypted: undefined, streamKey: created.streamKey }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Impossible de créer le live." }, { status: 502 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await getAuthenticated(request);
  if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  const body = await request.json();
  const streams = getLiveStreams();
  const found = streams.find((stream) => stream.id === body.id);
  if (!found) return NextResponse.json({ error: "Live introuvable." }, { status: 404 });
  if (session.role !== "superadmin" && found.producerId !== session.sub) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });

  if (!["offline", "live", "ended", "error"].includes(body.status)) {
    return NextResponse.json({ error: "Statut invalide." }, { status: 400 });
  }
  const now = new Date().toISOString();
  const updated = streams.map((stream) => stream.id === found.id ? {
    ...stream,
    status: body.status,
    startedAt: body.status === "live" ? stream.startedAt || now : stream.startedAt,
    endedAt: body.status === "ended" ? now : stream.endedAt,
    updatedAt: now,
  } : stream);
  saveLiveStreams(updated);
  addAudit("LIVE_STATUS_CHANGED", `Statut du live changé en ${body.status}`, request.headers.get("x-forwarded-for") ?? "unknown", String(session.sub));
  return NextResponse.json({ ...updated.find((stream) => stream.id === found.id), streamKeyEncrypted: undefined });
}
