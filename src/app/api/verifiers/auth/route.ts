import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { readJson, writeJson } from "../../../lib/data.server";
import { addAudit } from "../../../lib/store.server";
import type { VerifierAccount } from "../route";

const COOKIE_NAME = "kinlive_verifier_session";

type VerifierSession = {
  id: string;
  verifierId: string;
  eventId: string;
  expiresAt: string;
};

function getSessions() {
  return readJson<VerifierSession[]>("verifier_sessions.json", []);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const token = String(body.token ?? "");
  const password = String(body.password ?? "");
  if (!token || !password) return NextResponse.json({ error: "Lien ou mot de passe invalide." }, { status: 400 });

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const verifiers = readJson<VerifierAccount[]>("verifiers.json", []);
  const verifier = verifiers.find((item) => item.tokenHash === tokenHash && item.status === "active");
  if (!verifier) return NextResponse.json({ error: "Lien vérificateur invalide ou révoqué." }, { status: 404 });
  if (new Date(verifier.expiresAt).getTime() <= Date.now()) {
    writeJson("verifiers.json", verifiers.map((item) => item.id === verifier.id ? { ...item, status: "revoked" } : item));
    return NextResponse.json({ error: "Ce lien vérificateur a expiré." }, { status: 410 });
  }
  if (!(await bcrypt.compare(password, verifier.passwordHash))) {
    const attempts = readJson<Array<{ tokenHash: string; at: number }>>("verifier_login_attempts.json", []);
    const recent = attempts.filter((attempt) => attempt.tokenHash === tokenHash && attempt.at > Date.now() - 15 * 60 * 1000);
    writeJson("verifier_login_attempts.json", [...attempts, { tokenHash, at: Date.now() }].slice(-10000));
    if (recent.length >= 4) {
      writeJson("verifiers.json", verifiers.map((item) => item.id === verifier.id ? { ...item, status: "revoked" } : item));
      addAudit("VERIFIER_AUTO_REVOKED", `Vérificateur révoqué après échecs ${verifier.email}`, request.headers.get("x-forwarded-for") ?? "unknown", verifier.id);
      return NextResponse.json({ error: "Compte vérificateur bloqué après plusieurs échecs." }, { status: 429 });
    }
    addAudit("VERIFIER_LOGIN_FAILED", `Échec connexion vérificateur ${verifier.email}`, request.headers.get("x-forwarded-for") ?? "unknown", verifier.id);
    return NextResponse.json({ error: "Mot de passe incorrect." }, { status: 401 });
  }

  const id = randomUUID();
  const expiresAt = verifier.expiresAt;
  writeJson("verifier_sessions.json", [...getSessions(), { id, verifierId: verifier.id, eventId: verifier.eventId, expiresAt }]);
  addAudit("VERIFIER_LOGIN_SUCCESS", `Connexion vérificateur ${verifier.email}`, request.headers.get("x-forwarded-for") ?? "unknown", verifier.id);
  const response = NextResponse.json({ success: true, eventId: verifier.eventId, name: verifier.name });
  response.cookies.set(COOKIE_NAME, id, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: Math.max(1, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)) });
  return response;
}

export async function GET(request: NextRequest) {
  const sessionId = request.cookies.get(COOKIE_NAME)?.value;
  const session = getSessions().find((item) => item.id === sessionId && new Date(item.expiresAt).getTime() > Date.now());
  if (!session) return NextResponse.json({ authenticated: false }, { status: 401 });
  const verifier = readJson<VerifierAccount[]>("verifiers.json", []).find((item) => item.id === session.verifierId && item.status === "active");
  if (!verifier) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({ authenticated: true, eventId: session.eventId, name: verifier.name });
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
