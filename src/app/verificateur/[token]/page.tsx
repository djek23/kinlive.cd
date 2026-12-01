"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, LogOut, ScanLine, Ticket, XCircle } from "lucide-react";

export default function VerificateurPage() {
  const params = useParams();
  const router = useRouter();
  const token = String(params.token ?? "");
  const [password, setPassword] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [name, setName] = useState("");
  const [eventId, setEventId] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState<boolean | null>(null);
  const [verifiedCount, setVerifiedCount] = useState(0);

  async function refreshVerifiedCount() {
    const response = await fetch("/api/tickets/verify-verifier");
    if (!response.ok) return;
    const body = await response.json() as { count?: number };
    setVerifiedCount(body.count || 0);
  }

  useEffect(() => {
    void fetch("/api/verifiers/auth").then(async (response) => {
      if (!response.ok) return;
      const body = await response.json() as { authenticated: boolean; name?: string; eventId?: string };
      if (body.authenticated) {
        setAuthenticated(true);
        setName(body.name || "Vérificateur");
        setEventId(body.eventId || "");
        void refreshVerifiedCount();
      }
    });
  }, []);

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const response = await fetch("/api/verifiers/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const body = await response.json().catch(() => ({ error: "Connexion impossible." })) as { error?: string; name?: string; eventId?: string };
    if (!response.ok) {
      setMessage(body.error || "Connexion impossible.");
      return;
    }
    setAuthenticated(true);
    setName(body.name || "Vérificateur");
    setEventId(body.eventId || "");
    await refreshVerifiedCount();
  }

  async function verifyTicket(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSuccess(null);
    const response = await fetch("/api/tickets/verify-verifier", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const body = await response.json().catch(() => ({ valid: false, reason: "Vérification impossible." })) as { valid: boolean; reason?: string; customerName?: string; ticketType?: string; remaining?: number; scannedCount?: number };
    setSuccess(body.valid);
    if (typeof body.scannedCount === "number") setVerifiedCount(body.scannedCount);
    setMessage(body.valid
      ? `Billet accepté — ${body.customerName || "Détenteur"} · ${body.ticketType || "Billet"}${typeof body.remaining === "number" ? ` · ${body.remaining} entrée(s) restante(s)` : ""}`
      : body.reason || "Billet refusé.");
    if (body.valid) {
      setCode("");
    }
  }

  async function logout() {
    await fetch("/api/verifiers/auth", { method: "DELETE" });
    setAuthenticated(false);
  }

  if (!authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#111111] px-5 text-white">
        <button onClick={() => router.push("/")} className="absolute left-5 top-5 flex items-center gap-2 text-sm text-white/55"><ArrowLeft size={17}/> Retour</button>
        <section className="w-full max-w-[440px] rounded-2xl border border-white/10 bg-[#191919] p-7">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#ff7a00] text-black"><ScanLine size={28}/></div>
          <h1 className="mt-5 text-center text-2xl font-black">Accès vérificateur</h1>
          <p className="mt-2 text-center text-sm text-white/45">Entrez le mot de passe fourni par l’organisateur.</p>
          <form onSubmit={login} className="mt-6 space-y-4">
            <label className="block text-sm font-bold">Mot de passe
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required className="mt-2 h-12 w-full rounded-lg border border-white/10 bg-black/40 px-4 outline-none focus:border-[#ff7a00]" />
            </label>
            {message && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{message}</p>}
            <button className="h-12 w-full rounded-lg bg-[#ff7a00] text-sm font-black text-black">Ouvrir le scanner</button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#111111] text-white">
      <header className="border-b border-white/10 bg-[#161616]">
        <div className="mx-auto flex h-[72px] max-w-[720px] items-center px-5">
          <div><p className="text-xs font-black uppercase text-[#ff7a00]">Vérificateur</p><p className="text-sm font-bold">{name}</p></div>
          <button onClick={logout} className="ml-auto flex h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-sm"><LogOut size={16}/> Quitter</button>
        </div>
      </header>
      <section className="mx-auto max-w-[720px] px-5 py-8">
        <div className="rounded-2xl border border-white/10 bg-[#191919] p-5 sm:p-7">
          <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
            <div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-full bg-[#ff7a00]/10 text-[#ff7a00]"><Ticket size={23}/></div><div><p className="text-xs text-white/40">Événement autorisé</p><p className="mt-1 text-sm font-black">{eventId}</p></div></div>
            <button type="button" onClick={refreshVerifiedCount} className="flex h-[58px] items-center justify-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4" aria-label="Actualiser le nombre de billets vérifiés">
              <span className="text-3xl font-black text-emerald-400">{verifiedCount}</span><span className="text-left text-xs font-bold text-white/55">Billets<br/>vérifiés</span>
            </button>
          </div>
          <form onSubmit={verifyTicket} className="mt-6">
            <label className="block text-sm font-bold">Code du billet
              <div className="mt-2 flex gap-2">
                <input value={code} onChange={(event) => setCode(event.target.value)} required autoFocus placeholder="KL-XXXX-XXXX" className="h-14 min-w-0 flex-1 rounded-lg border border-white/10 bg-black/40 px-4 text-center text-lg font-black uppercase tracking-wider outline-none focus:border-[#ff7a00]" />
                <button className="grid h-14 w-14 place-items-center rounded-lg bg-[#ff7a00] text-black" aria-label="Scanner"><ScanLine size={24}/></button>
              </div>
            </label>
          </form>
          {success !== null && <div className={`mt-5 flex items-start gap-3 rounded-xl border p-4 ${success ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-red-500/30 bg-red-500/10 text-red-300"}`}>{success ? <CheckCircle2 className="mt-0.5 shrink-0"/> : <XCircle className="mt-0.5 shrink-0"/>}<p className="text-sm font-bold">{message}</p></div>}
          <p className="mt-5 text-xs leading-5 text-white/35">Ce compte vérificateur ne peut accepter que les billets associés à cet événement. Le compte expire automatiquement à la fin de l’événement.</p>
          <p className="mt-3 text-center text-sm text-white/50">Billets vérifiés: {verifiedCount}</p>
        </div>
      </section>
    </main>
  );
}
