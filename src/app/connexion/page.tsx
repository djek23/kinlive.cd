"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, UserRound } from "lucide-react";
import { getProducers, saveProducer } from "../lib/kinlive";

export default function ConnexionPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim().toLowerCase();
    const password = String(form.get("password"));

    if (mode === "register") {
      const name = String(form.get("name")).trim();
      const phone = String(form.get("phone")).trim();
      if (!name || !phone) { setError("Complétez tous les champs."); return; }
      const producers = getProducers();
      if (producers.some((producer) => producer.email === email)) {
        setError("Cette adresse email est déjà utilisée."); return;
      }
      saveProducer({ id: crypto.randomUUID(), name, email, phone, password, role: "producer" });
      router.push("/organisateur");
      return;
    }

    const producer = getProducers().find((item) => item.email === email && item.password === password);
    if (!producer) { setError("Email ou mot de passe incorrect."); return; }
    window.localStorage.setItem("kinlive_session", JSON.stringify(producer));
    router.push("/organisateur");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#111111] px-5 py-12 text-white">
      <div className="absolute left-5 top-5"><button onClick={() => router.push("/")} className="flex items-center gap-2 text-sm text-white/60 hover:text-white"><ArrowLeft size={17}/> Retour</button></div>
      <section className="w-full max-w-[460px] rounded-2xl border border-white/10 bg-[#191919] p-6 shadow-2xl sm:p-8">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-[#ff7a00] text-black"><UserRound size={28}/></div>
          <h1 className="text-2xl font-black">Espace organisateur</h1>
          <p className="mt-2 text-sm text-white/50">Gérez vos événements et vos ventes</p>
        </div>
        <div className="mb-6 grid grid-cols-2 rounded-lg bg-black p-1">
          <button onClick={() => { setMode("login"); setError(""); }} className={`rounded-md py-2.5 text-sm font-bold ${mode === "login" ? "bg-[#ff7a00] text-black" : "text-white/60"}`}>Connexion</button>
          <button onClick={() => { setMode("register"); setError(""); }} className={`rounded-md py-2.5 text-sm font-bold ${mode === "register" ? "bg-[#ff7a00] text-black" : "text-white/60"}`}>Créer un compte</button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {mode === "register" && <label className="block text-sm font-bold">Nom de l&apos;organisation<input name="name" required className="mt-2 h-12 w-full rounded-lg border border-white/10 bg-black/40 px-4 outline-none focus:border-[#ff7a00]" placeholder="Studio Kin Productions" /></label>}
          {mode === "register" && <label className="block text-sm font-bold">Téléphone<input name="phone" required className="mt-2 h-12 w-full rounded-lg border border-white/10 bg-black/40 px-4 outline-none focus:border-[#ff7a00]" placeholder="+243 900 000 000" /></label>}
          <label className="block text-sm font-bold">Adresse email<input name="email" type="email" required className="mt-2 h-12 w-full rounded-lg border border-white/10 bg-black/40 px-4 outline-none focus:border-[#ff7a00]" placeholder="contact@votreentreprise.cd" /></label>
          <label className="block text-sm font-bold">Mot de passe<div className="relative"><input name="password" type={showPassword ? "text" : "password"} required minLength={6} className="mt-2 h-12 w-full rounded-lg border border-white/10 bg-black/40 px-4 pr-12 outline-none focus:border-[#ff7a00]" placeholder="Minimum 6 caractères" /><button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 mt-1 text-white/45" aria-label="Afficher le mot de passe">{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>
          {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}
          <button className="h-12 w-full rounded-lg bg-[#ff7a00] text-sm font-black text-black">{mode === "login" ? "Se connecter" : "Créer mon compte"}</button>
        </form>
      </section>
    </main>
  );
}
