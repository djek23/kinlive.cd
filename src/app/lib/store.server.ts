import fs from "node:fs";
import path from "node:path";
import type { SecureAccount } from "./security.server";

const dataDirectory = path.join(process.cwd(), "data");
const accountFile = path.join(dataDirectory, "accounts.json");
const auditFile = path.join(dataDirectory, "audit.json");
const authSessionFile = path.join(dataDirectory, "auth_sessions.json");
const loginAttemptFile = path.join(dataDirectory, "login_attempts.json");

export type AuditEntry = {
  id: string;
  at: string;
  accountId?: string;
  action: string;
  detail: string;
  ip: string;
};

function ensure() {
  fs.mkdirSync(dataDirectory, { recursive: true });
  if (!fs.existsSync(accountFile)) fs.writeFileSync(accountFile, "[]", "utf8");
  if (!fs.existsSync(auditFile)) fs.writeFileSync(auditFile, "[]", "utf8");
  if (!fs.existsSync(authSessionFile)) fs.writeFileSync(authSessionFile, "[]", "utf8");
  if (!fs.existsSync(loginAttemptFile)) fs.writeFileSync(loginAttemptFile, "[]", "utf8");
}

export function getAccounts(): SecureAccount[] {
  ensure();
  return JSON.parse(fs.readFileSync(accountFile, "utf8"));
}

export function saveAccounts(accounts: SecureAccount[]) {
  ensure();
  fs.writeFileSync(accountFile, JSON.stringify(accounts, null, 2), "utf8");
}

export function getAccountByEmail(email: string) {
  return getAccounts().find((account) => account.email.toLowerCase() === email.toLowerCase()) ?? null;
}

export function getAccountById(id: string) {
  return getAccounts().find((account) => account.id === id) ?? null;
}

export function addAudit(action: string, detail: string, ip = "unknown", accountId?: string) {
  ensure();
  const entries = JSON.parse(fs.readFileSync(auditFile, "utf8")) as AuditEntry[];
  entries.unshift({ id: crypto.randomUUID(), at: new Date().toISOString(), action, detail, ip, accountId });
  fs.writeFileSync(auditFile, JSON.stringify(entries.slice(0, 5000), null, 2), "utf8");
}

export function getAudit() {
  ensure();
  return JSON.parse(fs.readFileSync(auditFile, "utf8")) as AuditEntry[];
}

export type AuthSession = {
  id: string;
  accountId: string;
  role: "producer" | "superadmin";
  ip: string;
  deviceId: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
};

export function getAuthSessions(): AuthSession[] {
  ensure();
  return JSON.parse(fs.readFileSync(authSessionFile, "utf8"));
}

export function saveAuthSessions(sessions: AuthSession[]) {
  ensure();
  fs.writeFileSync(authSessionFile, JSON.stringify(sessions.slice(-5000), null, 2), "utf8");
}

export function revokeAccountSessions(accountId: string) {
  const now = new Date().toISOString();
  saveAuthSessions(getAuthSessions().map((session) => session.accountId === accountId && !session.revokedAt
    ? { ...session, revokedAt: now }
    : session));
}

export type LoginAttempt = { id: string; email: string; ip: string; at: string };

export function getLoginAttempts(): LoginAttempt[] {
  ensure();
  return JSON.parse(fs.readFileSync(loginAttemptFile, "utf8"));
}

export function addLoginAttempt(email: string, ip: string) {
  ensure();
  const attempts = getLoginAttempts();
  attempts.push({ id: crypto.randomUUID(), email, ip, at: new Date().toISOString() });
  saveLoginAttempts(attempts);
}

export function saveLoginAttempts(attempts: LoginAttempt[]) {
  ensure();
  fs.writeFileSync(loginAttemptFile, JSON.stringify(attempts.slice(-20000), null, 2), "utf8");
}
