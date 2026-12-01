import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { readJson, writeJson } from "../../../lib/data.server";
import { addAudit } from "../../../lib/store.server";

type Sale = { id: string; status: "paid" | "pending" | "cancelled"; paymentMethod: string };
type Provider = { id: string; secretKey: string; webhookUrl: string };

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  let body: Record<string, unknown>;
  try { body = JSON.parse(rawBody); } catch { return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 }); }

  const saleId = String(body.saleId ?? body.reference ?? "");
  if (!saleId) return NextResponse.json({ error: "Référence vente requise." }, { status: 400 });
  const providers = readJson<Provider[]>("payments.json", []);
  const signature = request.headers.get("x-kinlive-signature") ?? request.headers.get("x-signature") ?? "";

  const authenticatedProvider = providers.find((provider) => {
    if (!provider.secretKey || !signature) return false;
    const expected = createHmac("sha256", provider.secretKey).update(rawBody).digest("hex");
    const supplied = Buffer.from(signature);
    const calculated = Buffer.from(expected);
    return supplied.length === calculated.length && timingSafeEqual(supplied, calculated);
  });
  if (!authenticatedProvider) return NextResponse.json({ error: "Signature invalide." }, { status: 401 });

  const paid = ["paid", "success", "completed", "succeeded"].includes(String(body.status ?? "").toLowerCase());
  const cancelled = ["cancelled", "failed", "expired", "rejected"].includes(String(body.status ?? "").toLowerCase());
  if (!paid && !cancelled) return NextResponse.json({ received: true });

  const sales = readJson<Sale[]>("sales.json", []);
  const saleStatus: Sale["status"] = paid ? "paid" : "cancelled";
  const updated = sales.map((sale) => sale.id === saleId ? { ...sale, status: saleStatus } : sale);
  writeJson("sales.json", updated);
  addAudit(paid ? "PAYMENT_CONFIRMED" : "PAYMENT_CANCELLED", `Paiement ${saleId}: ${saleStatus}`, request.headers.get("x-forwarded-for") ?? "unknown");
  return NextResponse.json({ received: true });
}
