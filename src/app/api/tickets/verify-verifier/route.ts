import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { readJson, writeJson } from "../../../lib/data.server";
import { addAudit } from "../../../lib/store.server";

const COOKIE_NAME = "kinlive_verifier_session";

type VerifierAccount = { id: string; eventId: string; status: "active" | "revoked"; expiresAt: string };
type VerifierSession = { id: string; verifierId: string; eventId: string; expiresAt: string };
type Sale = { id: string; code: string; codeHash?: string; eventId: string; status: string; quantity?: number; quantityRemaining?: number; customerName?: string; ticketType?: string; redeemedAt?: string; usedAt?: string };

export async function POST(request: NextRequest) {
  const sessionId = request.cookies.get(COOKIE_NAME)?.value;
  const session = readJson<VerifierSession[]>("verifier_sessions.json", []).find((item) => item.id === sessionId && new Date(item.expiresAt).getTime() > Date.now());
  if (!session) return NextResponse.json({ valid: false, reason: "Session vérificateur invalide ou expirée." }, { status: 401 });

  const verifier = readJson<VerifierAccount[]>("verifiers.json", []).find((item) => item.id === session.verifierId && item.status === "active" && new Date(item.expiresAt).getTime() > Date.now());
  if (!verifier || verifier.eventId !== session.eventId) return NextResponse.json({ valid: false, reason: "Ce compte vérificateur n’est plus autorisé." }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const code = String(body.code ?? "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (!code) return NextResponse.json({ valid: false, reason: "Code billet requis." }, { status: 400 });

  const hash = createHash("sha256").update(code).digest("hex");
  const sales = readJson<Sale[]>("sales.json", []);
  const ticket = sales.find((sale) => sale.status === "paid" && (sale.code === code || sale.codeHash === hash));
  if (!ticket) {
    addAudit("TICKET_SCAN_INVALID", `Scan invalide: ${code}`, request.headers.get("x-forwarded-for") ?? "unknown", verifier.id);
    return NextResponse.json({ valid: false, reason: "Billet invalide, annulé ou inconnu." }, { status: 404 });
  }
  if (ticket.eventId !== verifier.eventId) {
    addAudit("TICKET_SCAN_WRONG_EVENT", `Billet d’un autre événement: ${code}`, request.headers.get("x-forwarded-for") ?? "unknown", verifier.id);
    return NextResponse.json({ valid: false, reason: "Ce billet appartient à un autre événement." }, { status: 409 });
  }

  const remaining = ticket.quantityRemaining ?? ticket.quantity ?? 1;
  if (remaining <= 0) {
    addAudit("TICKET_SCAN_USED", `Billet déjà utilisé: ${code}`, request.headers.get("x-forwarded-for") ?? "unknown", verifier.id);
    return NextResponse.json({ valid: false, reason: "Ce billet est déjà entièrement utilisé." }, { status: 409 });
  }

  const nowRemaining = remaining - 1;
  writeJson("sales.json", sales.map((sale) => sale.id === ticket.id
    ? { ...sale, quantityRemaining: nowRemaining, redeemedAt: sale.redeemedAt || new Date().toISOString(), usedAt: new Date().toISOString() }
    : sale));
  addAudit("TICKET_SCAN_VALID", `Billet accepté: ${code}`, request.headers.get("x-forwarded-for") ?? "unknown", verifier.id);

  const scannedCount = sales
    .filter((sale) => sale.status === "paid" && sale.eventId === verifier.eventId)
    .reduce((total, sale) => {
      const quantity = Math.max(1, sale.quantity ?? 1);
      const remaining = sale.quantityRemaining ?? quantity;
      return total + Math.max(0, quantity - remaining);
    }, 0);

  return NextResponse.json({
    valid: true,
    remaining: nowRemaining,
    scannedCount,
    customerName: ticket.customerName,
    ticketType: ticket.ticketType,
  });
}

export async function GET(request: NextRequest) {
  const sessionId = request.cookies.get(COOKIE_NAME)?.value;
  const session = readJson<VerifierSession[]>("verifier_sessions.json", []).find((item) => item.id === sessionId && new Date(item.expiresAt).getTime() > Date.now());
  if (!session) return NextResponse.json({ count: 0, reason: "Session expirée." }, { status: 401 });

  const verifier = readJson<VerifierAccount[]>("verifiers.json", []).find((item) => item.id === session.verifierId && item.status === "active" && new Date(item.expiresAt).getTime() > Date.now());
  if (!verifier) return NextResponse.json({ count: 0, reason: "Vérificateur révoqué." }, { status: 403 });

  const sales = readJson<Sale[]>("sales.json", []);
  const count = sales
    .filter((sale) => sale.status === "paid" && sale.eventId === verifier.eventId)
    .reduce((total, sale) => {
      const quantity = Math.max(1, sale.quantity ?? 1);
      const remaining = sale.quantityRemaining ?? quantity;
      return total + Math.max(0, quantity - remaining);
    }, 0);
  return NextResponse.json({ count });
}
