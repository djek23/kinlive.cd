import { createHmac, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { readJson, writeJson } from "../../../lib/data.server";

export type PaymentProvider = {
  id: "orange" | "airtel" | "mpesa" | "card";
  name: string;
  enabled: boolean;
  publicKey: string;
  secretKey: string;
  webhookUrl: string;
  checkoutUrl?: string;
  currency?: "USD" | "CDF";
};

export async function POST(request: NextRequest) {
  const body = await request.json();
  const providerId = String(body.providerId ?? "");
  const amount = Number(body.amount);
  const quantity = Math.max(1, Number(body.quantity ?? 1));
  if (!providerId || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Informations de paiement incomplètes." }, { status: 400 });
  }

  const providers = readJson<PaymentProvider[]>("payments.json", []);
  const provider = providers.find((item) => item.id === providerId && item.enabled);
  if (!provider) return NextResponse.json({ error: "Cette passerelle n'est pas disponible." }, { status: 400 });
  if (!provider.secretKey || !provider.checkoutUrl) {
    return NextResponse.json({ error: `La passerelle ${provider.name} n'est pas entièrement configurée.` }, { status: 400 });
  }

  const saleId = randomUUID();
  const reference = `KL-${randomUUID().replace(/-/g, "").slice(0, 14).toUpperCase()}`;
  const timestamp = new Date().toISOString();
  const payload = {
    saleId,
    reference,
    amount,
    currency: body.currency === "CDF" ? "CDF" : provider.currency ?? "USD",
    quantity,
    eventId: String(body.eventId ?? ""),
    eventTitle: String(body.eventTitle ?? ""),
    customerName: String(body.customerName ?? ""),
    phone: String(body.phone ?? ""),
    email: String(body.email ?? ""),
    ticketType: String(body.ticketType ?? "Standard"),
    producerId: String(body.producerId ?? ""),
    callbackUrl: `${new URL(request.url).origin}/api/payments/webhook`,
  };

  const sales = readJson<Array<Record<string, unknown>&{ id: string }>>("sales.json", []);
  sales.unshift({
    id: saleId,
    code: reference,
    codeHash: String(body.codeHash ?? ""),
    eventId: payload.eventId,
    eventTitle: payload.eventTitle,
    ticketType: payload.ticketType,
    customerName: payload.customerName,
    phone: payload.phone,
    email: payload.email,
    amount,
    currency: payload.currency,
    paymentMethod: provider.name,
    status: "pending",
    quantity,
    quantityRemaining: quantity,
    createdAt: timestamp,
    producerId: payload.producerId,
  });
  writeJson("sales.json", sales);

  const signature = createHmac("sha256", provider.secretKey).update(JSON.stringify(payload)).digest("hex");
  try {
    const gatewayResponse = await fetch(provider.checkoutUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${provider.secretKey}`,
        "Content-Type": "application/json",
        "X-Kinlive-Signature": signature,
      },
      body: JSON.stringify(payload),
    });
    const gatewayBody = await gatewayResponse.json().catch(() => ({})) as Record<string, unknown>;
    if (!gatewayResponse.ok) {
      return NextResponse.json({ error: String(gatewayBody.error || gatewayBody.message || "Initialisation du paiement impossible.") }, { status: 502 });
    }
    const checkoutUrl = String(gatewayBody.checkoutUrl || gatewayBody.redirectUrl || gatewayBody.url || "");
    return NextResponse.json({ saleId, reference, status: "pending", checkoutUrl, gateway: gatewayBody });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Passerelle inaccessible." }, { status: 502 });
  }
}
