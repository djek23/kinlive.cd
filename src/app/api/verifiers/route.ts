import { randomUUID, createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "../../lib/security.server";
import { readJson, writeJson } from "../../lib/data.server";
import { addAudit } from "../../lib/store.server";

export type VerifierAccount = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  eventId: string;
  producerId: string;
  tokenHash: string;
  status: "active" | "revoked";
  expiresAt: string;
  createdAt: string;
};

type EventRecord = { id: string; title: string; producerId: string; eventDate?: string };

async function authenticate(request: NextRequest) {
  const token = request.cookies.get("kinlive_session")?.value;
  if (!token) return null;
  return verifySession(token);
}

function getVerifiers() {
  return readJson<VerifierAccount[]>("verifiers.json", []);
}

export async function GET(request: NextRequest) {
  const session = await authenticate(request);
  if (!session || session.role !== "producer") return NextResponse.json({ error: "Compte organisateur requis." }, { status: 403 });
  const eventId = request.nextUrl.searchParams.get("eventId") ?? "";
  const verifiers = getVerifiers().filter((item) => item.producerId === session.sub && (!eventId || item.eventId === eventId));
  return NextResponse.json(verifiers.map(({ passwordHash, tokenHash, ...item }) => ({
    ...item,
    active: item.status === "active" && new Date(item.expiresAt).getTime() > Date.now(),
  })));
}

export async function POST(request: NextRequest) {
  const session = await authenticate(request);
  if (!session || session.role !== "producer") return NextResponse.json({ error: "Compte organisateur requis." }, { status: 403 });
  const body = await request.json();
  const eventId = String(body.eventId ?? "");
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!eventId || !name || !email || password.length < 8) {
    return NextResponse.json({ error: "Nom, email, mot de passe et événement sont requis." }, { status: 400 });
  }

  const events = readJson<EventRecord[]>("events.json", []);
  const event = events.find((item) => item.id === eventId);
  if (!event) return NextResponse.json({ error: "Événement introuvable." }, { status: 404 });
  if (event.producerId !== session.sub) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });

  const verifiers = getVerifiers();
  if (verifiers.some((item) => item.eventId === eventId && item.email === email && item.status === "active")) {
    return NextResponse.json({ error: "Ce vérificateur existe déjà pour cet événement." }, { status: 409 });
  }

  const token = randomBytes(24).toString("base64url");
  const expiresAt = event.eventDate
    ? new Date(`${event.eventDate}T23:59:59.999`).toISOString()
    : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const verifier: VerifierAccount = {
    id: randomUUID(),
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    eventId,
    producerId: String(session.sub),
    tokenHash: createHash("sha256").update(token).digest("hex"),
    status: "active",
    expiresAt,
    createdAt: new Date().toISOString(),
  };
  writeJson("verifiers.json", [verifier, ...verifiers]);
  addAudit("VERIFIER_CREATED", `Vérificateur ${email} créé pour ${event.title}`, request.headers.get("x-forwarded-for") ?? "unknown", String(session.sub));

  const origin = new URL(request.url).origin;
  return NextResponse.json({
    success: true,
    verifier: {
      id: verifier.id,
      name,
      email,
      eventId,
      expiresAt,
      active: true,
    },
    link: `${origin}/verificateur/${token}`,
  }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const session = await authenticate(request);
  if (!session || session.role !== "producer") return NextResponse.json({ error: "Compte organisateur requis." }, { status: 403 });
  const verifierId = request.nextUrl.searchParams.get("id") ?? "";
  const verifiers = getVerifiers();
  const verifier = verifiers.find((item) => item.id === verifierId);
  if (!verifier) return NextResponse.json({ error: "Vérificateur introuvable." }, { status: 404 });
  if (verifier.producerId !== session.sub) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  writeJson("verifiers.json", verifiers.map((item) => item.id === verifierId ? { ...item, status: "revoked" } : item));
  addAudit("VERIFIER_REVOKED", `Vérificateur ${verifier.email} révoqué`, request.headers.get("x-forwarded-for") ?? "unknown", String(session.sub));
  return NextResponse.json({ success: true });
}
