import { NextRequest, NextResponse } from "next/server";
import { createPendingTwoFactor, createSession, verifyPassword } from "../../../lib/security.server";
import { addAudit, addLoginAttempt, getAccountByEmail, getAccounts, getLoginAttempts, saveAccounts, getAuthSessions, saveAuthSessions } from "../../../lib/store.server";
import { randomUUID } from "node:crypto";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const recentAttempts = getLoginAttempts().filter((attempt) => attempt.ip === ip && new Date(attempt.at).getTime() > now - 15 * 60 * 1000);
  const emailAttempts = recentAttempts.filter((attempt) => attempt.email === email);
  if (recentAttempts.length >= 20 || emailAttempts.length >= 8) {
    addAudit("LOGIN_RATE_LIMITED", `Connexion limitée pour ${email}`, ip);
    return NextResponse.json({ error: "Trop de tentatives. Réessayez dans 15 minutes." }, { status: 429 });
  }

  const account = getAccountByEmail(email);

  if (!account) {
    addLoginAttempt(email, ip);
    addAudit("LOGIN_FAILED", `Connexion inconnue ${email}`, ip);
    return NextResponse.json({ error: "Identifiants incorrects." }, { status: 401 });
  }
  if (account.lockedUntil && new Date(account.lockedUntil).getTime() > Date.now()) {
    addAudit("LOGIN_LOCKED", `Compte verrouillé ${email}`, ip, account.id);
    return NextResponse.json({ error: "Compte temporairement verrouillé. Réessayez plus tard." }, { status: 423 });
  }
  if (!(await verifyPassword(password, account.passwordHash))) {
    addLoginAttempt(email, ip);
    const accounts = getAccounts();
    const failedAttempts = account.failedAttempts + 1;
    const updated = accounts.map((item) => item.id === account.id
      ? { ...item, failedAttempts, lockedUntil: failedAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : item.lockedUntil }
      : item);
    saveAccounts(updated);
    addAudit("LOGIN_FAILED", `Mot de passe incorrect ${email} (${failedAttempts}/5)`, ip, account.id);
    return NextResponse.json({ error: "Identifiants incorrects." }, { status: 401 });
  }
  if (account.status !== "active") {
    addAudit("LOGIN_BLOCKED", `Compte ${account.status} ${email}`, ip, account.id);
    return NextResponse.json({ error: account.status === "pending" ? "Compte en attente d’approbation." : "Compte suspendu." }, { status: 403 });
  }
  if (!account.emailVerified) {
    return NextResponse.json({ error: "Vérification de l’adresse email requise.", requiresEmailVerification: true }, { status: 403 });
  }
  if (account.twoFactorEnabled) {
    const pendingToken = await createPendingTwoFactor(account.id);
    return NextResponse.json({ requiresTwoFactor: true, pendingToken });
  }

  const accounts = getAccounts();
  saveAccounts(accounts.map((item) => item.id === account.id ? { ...item, failedAttempts: 0, lockedUntil: undefined } : item));
  const sessionId = randomUUID();
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  saveAuthSessions([...getAuthSessions(), {
    id: sessionId,
    accountId: account.id,
    role: account.role,
    ip,
    deviceId: String(body.deviceId ?? "unknown").slice(0, 128),
    createdAt: new Date().toISOString(),
    expiresAt,
  }]);
  const token = await createSession(account, sessionId);
  const response = NextResponse.json({ success: true, account: { id: account.id, name: account.name, role: account.role } });
  response.cookies.set("kinlive_session", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 2 * 60 * 60 });
  addAudit("LOGIN_SUCCESS", `Connexion réussie ${email}`, ip, account.id);
  return response;
}
