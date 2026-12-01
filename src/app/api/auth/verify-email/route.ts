import { createHash, randomInt } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { readJson, writeJson } from "../../../lib/data.server";
import { addAudit, getAccountByEmail, getAccounts, saveAccounts } from "../../../lib/store.server";

type EmailCode = { email: string; codeHash: string; expiresAt: string; attempts: number };

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();
  const code = String(body.code ?? "").trim();
  if (!email) return NextResponse.json({ error: "Adresse email requise." }, { status: 400 });

  const account = getAccountByEmail(email);
  if (!account) return NextResponse.json({ error: "Compte introuvable." }, { status: 404 });

  const codes = readJson<EmailCode[]>("email_verification_codes.json", []);

  if (!code) {
    const value = String(randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const codeHash = createHash("sha256").update(value).digest("hex");
    writeJson("email_verification_codes.json", [...codes.filter((item) => item.email !== email), { email, codeHash, expiresAt, attempts: 0 }]);
    addAudit("EMAIL_VERIFICATION_SENT", `Code vérification envoyé à ${email}`, request.headers.get("x-forwarded-for") ?? "unknown", account.id);
    // SMTP is intentionally not called yet: configure a mail provider before production.
    return NextResponse.json({ success: true, developmentCode: process.env.NODE_ENV !== "production" ? value : undefined });
  }

  const found = codes.find((item) => item.email === email);
  if (!found) return NextResponse.json({ error: "Demandez un nouveau code." }, { status: 404 });
  if (new Date(found.expiresAt).getTime() <= Date.now()) return NextResponse.json({ error: "Code expiré. Demandez-en un nouveau." }, { status: 410 });
  if (found.attempts >= 5) return NextResponse.json({ error: "Trop de tentatives. Demandez un nouveau code." }, { status: 429 });

  const hash = createHash("sha256").update(code).digest("hex");
  if (hash !== found.codeHash) {
    writeJson("email_verification_codes.json", codes.map((item) => item.email === email ? { ...item, attempts: item.attempts + 1 } : item));
    return NextResponse.json({ error: "Code invalide." }, { status: 401 });
  }

  saveAccounts(getAccounts().map((item) => item.id === account.id ? { ...item, emailVerified: true } : item));
  writeJson("email_verification_codes.json", codes.filter((item) => item.email !== email));
  addAudit("EMAIL_VERIFIED", `Adresse email vérifiée: ${email}`, request.headers.get("x-forwarded-for") ?? "unknown", account.id);
  return NextResponse.json({ success: true });
}
