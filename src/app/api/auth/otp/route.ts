import { NextRequest, NextResponse } from "next/server";
import { generateSecret, generateURI, verify } from "otplib";
import QRCode from "qrcode";
import { createSession, verifyPendingTwoFactor, verifySession } from "../../../lib/security.server";
import { addAudit, getAccountById, getAccounts, saveAccounts, getAuthSessions, saveAuthSessions } from "../../../lib/store.server";
import { randomUUID } from "node:crypto";

export async function POST(request: NextRequest) {
  const body = await request.json();

  if (body.action === "verify") {
    const pending = await verifyPendingTwoFactor(String(body.pendingToken ?? ""));
    if (!pending?.sub) return NextResponse.json({ error: "Challenge 2FA invalide ou expiré." }, { status: 401 });
    const accountId = String(pending.sub);
    const account = getAccountById(accountId);
    if (!account) return NextResponse.json({ error: "Compte introuvable." }, { status: 404 });
    if (!account.twoFactorSecret) return NextResponse.json({ error: "2FA non configurée." }, { status: 400 });
    const result = await verify({ secret: account.twoFactorSecret, token: String(body.code ?? "") });
    if (!result.valid) return NextResponse.json({ error: "Code 2FA invalide." }, { status: 401 });
    const sessionId = randomUUID();
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    saveAuthSessions([...getAuthSessions(), {
      id: sessionId,
      accountId: account.id,
      role: account.role,
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown",
      deviceId: String(body.deviceId ?? "unknown").slice(0, 128),
      createdAt: new Date().toISOString(),
      expiresAt,
    }]);
    const token = await createSession(account, sessionId);
    const response = NextResponse.json({ success: true });
    response.cookies.set("kinlive_session", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 2 * 60 * 60 });
    addAudit("LOGIN_SUCCESS_2FA", `Connexion 2FA réussie ${account.email}`, request.headers.get("x-forwarded-for") ?? "unknown", accountId);
    return response;
  }

  const cookieToken = request.cookies.get("kinlive_session")?.value;
  const currentSession = cookieToken ? await verifySession(cookieToken) : null;
  if (!currentSession?.sub) return NextResponse.json({ error: "Connexion requise pour configurer la 2FA." }, { status: 401 });

  const accountId = String(currentSession.sub);
  const account = getAccountById(accountId);
  if (!account) return NextResponse.json({ error: "Compte introuvable." }, { status: 404 });

  if (body.action === "setup") {
    const secret = generateSecret();
    const uri = generateURI({ issuer: "Kinlive", label: account.email, secret });
    const qrCode = await QRCode.toDataURL(uri);
    return NextResponse.json({ secret, qrCode });
  }

  if (body.action === "activate") {
    const secret = String(body.secret ?? "");
    const code = String(body.code ?? "");
    const result = await verify({ secret, token: code });
    if (!result.valid) return NextResponse.json({ error: "Code 2FA invalide." }, { status: 401 });
    saveAccounts(getAccounts().map((item) => item.id === accountId ? { ...item, twoFactorEnabled: true, twoFactorSecret: secret } : item));
    addAudit("2FA_ACTIVATED", `2FA activée pour ${account.email}`, request.headers.get("x-forwarded-for") ?? "unknown", accountId);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Action invalide." }, { status: 400 });
}
