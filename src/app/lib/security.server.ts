import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

export type SecureAccount = {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: "producer" | "superadmin";
  status: "pending" | "active" | "suspended";
  mustChangePassword: boolean;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  twoFactorSecret?: string;
  failedAttempts: number;
  lockedUntil?: string;
  ownerName?: string;
  city?: string;
  country?: string;
  rccm?: string;
  identityNumber?: string;
  createdAt: string;
};

export function getSessionSecret() {
  const secret = process.env.KINLIVE_SESSION_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") throw new Error("KINLIVE_SESSION_SECRET is required in production.");
    return new TextEncoder().encode("development-only-change-this-session-secret-2026");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSession(account: SecureAccount, sessionId = crypto.randomUUID()) {
  return new SignJWT({ sub: account.id, sid: sessionId, role: account.role, email: account.email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getSessionSecret());
}

export async function verifySession(token: string) {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    const sessionId = String(payload.sid ?? "");
    if (!sessionId) return null;
    const { getAuthSessions } = await import("./store.server");
    const session = getAuthSessions().find((item) => item.id === sessionId && !item.revokedAt && new Date(item.expiresAt).getTime() > Date.now());
    if (!session || session.accountId !== String(payload.sub)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function createPendingTwoFactor(accountId: string) {
  return new SignJWT({ sub: accountId, purpose: "2fa-pending" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getSessionSecret());
}

export async function verifyPendingTwoFactor(token: string) {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    if (payload.purpose !== "2fa-pending") return null;
    return payload;
  } catch {
    return null;
  }
}

export function encryptBuffer(buffer: Buffer) {
  const key = scryptSync(requireProductionSecret("KINLIVE_DOCUMENT_KEY") || "development-only-document-key-2026", "kinlive-document-salt", 32);
  const iv = randomBytes(16);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]);
}

export function decryptBuffer(buffer: Buffer) {
  const key = scryptSync(requireProductionSecret("KINLIVE_DOCUMENT_KEY") || "development-only-document-key-2026", "kinlive-document-salt", 32);
  const iv = buffer.subarray(0, 16);
  const tag = buffer.subarray(16, 32);
  const encrypted = buffer.subarray(32);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

export function isStrongPassword(password: string) {
  return password.length >= 12 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password);
}

export function requireProductionSecret(name: "KINLIVE_DOCUMENT_KEY" | "KINLIVE_STREAM_KEY" | "KINLIVE_LIVE_ACCESS_SECRET") {
  const value = process.env[name];
  if (!value && process.env.NODE_ENV === "production") throw new Error(`${name} is required in production.`);
  return value;
}
