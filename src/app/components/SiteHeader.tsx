"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronDown, Globe2, Menu, Ticket, UserRound, X } from "lucide-react";
import Image from "next/image";
import { useLocale } from "./LocaleProvider";
import { languages } from "../lib/translations";
import { getEvents, getTicketSales, type KinliveEvent } from "../lib/kinlive";

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { locale, setLocale, t } = useLocale();
  const [participatingEvents] = useState<Array<{ id: string; title: string; participants: number }>>(() => {
    const events = getEvents();
    const sales = getTicketSales();
    return events.map((event: KinliveEvent) => {
      const participants = sales
        .filter((sale) => sale.status === "paid" && (sale.eventId === event.id || sale.eventTitle === event.title))
        .reduce((total, sale) => {
          const quantity = Math.max(1, sale.quantity || 1);
          const remaining = sale.quantityRemaining ?? quantity;
          const verified = Math.max(0, quantity - remaining);
          return total + (verified > 0 ? verified : quantity);
        }, 0);
      return { id: event.id, title: event.title, participants };
    }).filter((event) => event.participants > 0).sort((a, b) => b.participants - a.participants).slice(0, 5);
  });

  return (
    <header className="relative z-50 border-b border-white/10 bg-[#111111]/95 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-[1280px] items-center px-5 lg:px-8">
        <Link href="/" className="flex h-12 items-center" aria-label="Kinlive accueil">
          <Image src="/kinlive-yellow.png" alt="Kinlive.cd" width={210} height={210} className="h-[68px] w-auto object-contain" priority />
        </Link>

        <nav className="ml-10 hidden items-center gap-7 text-[14px] font-semibold text-white/80 md:flex">
          <Link className="group relative py-2 transition-[color,transform] hover:-translate-y-0.5 focus-visible:-translate-y-0.5 hover:text-[#ff7a00]" href="/evenements?live=1">{t("En direct")}<span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-[#ff7a00] transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none" /></Link>
          <Link className="group relative py-2 transition-[color,transform] hover:-translate-y-0.5 focus-visible:-translate-y-0.5 hover:text-[#ff7a00]" href="/evenements">{t("Événements")}<span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-[#ff7a00] transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none" /></Link>
          <Link className="group relative py-2 transition-[color,transform] hover:-translate-y-0.5 focus-visible:-translate-y-0.5 hover:text-[#ff7a00]" href="/#categories">{t("Catégories")}<span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-[#ff7a00] transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none" /></Link>
          <details className="group relative">
            <summary className="cursor-pointer list-none py-2 text-white/80 hover:text-[#ff7a00]">{t("Les plus participés")}</summary>
            <div className="absolute right-0 top-full z-[60] mt-2 w-72 rounded-xl border border-white/10 bg-[#191919] p-2 shadow-2xl">
              {participatingEvents.length === 0 ? <p className="px-3 py-4 text-xs text-white/45">Aucune participation enregistrée.</p> : participatingEvents.map((event, index) => (
                <Link key={event.id} href={`/evenements/${event.id}`} className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm hover:bg-white/5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#ff7a00] text-xs font-black text-black">{index + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-bold">{event.title}</span>
                  <span className="shrink-0 text-xs font-bold text-[#ff7a00]">{event.participants}</span>
                </Link>
              ))}
            </div>
          </details>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <details className="group relative hidden sm:block">
            <summary
              aria-label={t("Choisir la langue")}
              className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-full px-3 text-sm font-semibold text-white/80 transition hover:bg-white/5"
            >
              <Globe2 size={17} /> {locale.toUpperCase()}
              <ChevronDown size={14} className="transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <div className="absolute right-0 top-full z-[60] mt-2 w-48 rounded-lg border border-white/10 bg-[#191919] p-1.5 shadow-xl">
              {languages.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  aria-pressed={locale === item.code}
                  onClick={(event) => {
                    setLocale(item.code);
                    event.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm text-white/80 transition hover:bg-white/5 hover:text-[#ff7a00] aria-pressed:text-[#ff7a00]"
                >
                  {item.label}
                  {locale === item.code && <Check size={15} aria-hidden="true" />}
                </button>
              ))}
            </div>
          </details>
          <Link href="/evenements" className="hidden h-10 items-center gap-2 rounded-lg border border-white/15 px-4 text-sm font-bold hover:bg-white/5 sm:flex">
            <Ticket size={17} /> {t("Mes billets")}
          </Link>
          <button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 sm:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={t("Menu")}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
          >
            <span className={`transition-transform duration-200 motion-reduce:transition-none ${menuOpen ? "rotate-90" : "rotate-0"}`}>
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </span>
          </button>
          <Link href="/connexion" className="grid h-10 w-10 place-items-center rounded-full bg-[#ff7a00] text-black sm:ml-1" aria-label={t("Compte organisateur")}>
            <UserRound size={18} />
          </Link>
        </div>
      </div>

      <nav
        id="mobile-navigation"
        aria-label="Navigation mobile"
        aria-hidden={!menuOpen}
        className={`grid max-h-0 overflow-hidden border-t border-transparent bg-[#111111] opacity-0 transition-[max-height,opacity,border-color] duration-300 ease-out pointer-events-none motion-reduce:transition-none md:hidden ${menuOpen ? "max-h-80 border-white/10 opacity-100 pointer-events-auto" : ""}`}
      >
        <div className="mobile-menu-inner px-5 py-5">
          <div className="flex flex-col gap-4 text-sm font-bold">
            <Link href="/evenements?live=1" tabIndex={menuOpen ? 0 : -1} onClick={() => setMenuOpen(false)} className={`group relative w-fit hover:-translate-y-0.5 focus-visible:-translate-y-0.5 hover:text-[#ff7a00] transition-[opacity,transform,color] duration-200 ease-out motion-reduce:transition-none ${menuOpen ? "translate-x-0 opacity-100 delay-50" : "-translate-x-2 opacity-0"}`}>{t("En direct")}<span aria-hidden="true" className="absolute inset-x-0 -bottom-1 h-0.5 origin-left scale-x-0 bg-[#ff7a00] transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none" /></Link>
            <Link href="/evenements" tabIndex={menuOpen ? 0 : -1} onClick={() => setMenuOpen(false)} className={`group relative w-fit hover:-translate-y-0.5 focus-visible:-translate-y-0.5 hover:text-[#ff7a00] transition-[opacity,transform,color] duration-200 ease-out motion-reduce:transition-none ${menuOpen ? "translate-x-0 opacity-100 delay-100" : "-translate-x-2 opacity-0"}`}>{t("Événements")}<span aria-hidden="true" className="absolute inset-x-0 -bottom-1 h-0.5 origin-left scale-x-0 bg-[#ff7a00] transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none" /></Link>
            <Link href="/#categories" tabIndex={menuOpen ? 0 : -1} onClick={() => setMenuOpen(false)} className={`group relative w-fit hover:-translate-y-0.5 focus-visible:-translate-y-0.5 hover:text-[#ff7a00] transition-[opacity,transform,color] duration-200 ease-out motion-reduce:transition-none ${menuOpen ? "translate-x-0 opacity-100 delay-150" : "-translate-x-2 opacity-0"}`}>{t("Catégories")}<span aria-hidden="true" className="absolute inset-x-0 -bottom-1 h-0.5 origin-left scale-x-0 bg-[#ff7a00] transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none" /></Link>
            <details className="group relative">
              <summary className="cursor-pointer list-none py-2 text-white/80 hover:text-[#ff7a00]">{t("Les plus participés")}</summary>
              <div className="absolute right-0 top-full z-[60] mt-2 w-72 rounded-xl border border-white/10 bg-[#191919] p-2 shadow-2xl">
                {participatingEvents.length === 0 ? <p className="px-3 py-4 text-xs text-white/45">Aucune participation enregistrée.</p> : participatingEvents.map((event, index) => (
                  <Link key={event.id} href={`/evenements/${event.id}`} className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm hover:bg-white/5">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#ff7a00] text-xs font-black text-black">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-bold">{event.title}</span>
                    <span className="shrink-0 text-xs font-bold text-[#ff7a00]">{event.participants}</span>
                  </Link>
                ))}
              </div>
            </details>
          </div>

          <div className="mt-6 flex flex-col gap-4 border-t border-white/10 pt-4 text-sm">
            <span className="font-semibold text-white/80">{t("Top des événements")}</span>
            {participatingEvents.length === 0 && <p className="text-white/60">{t("Aucun événement trouvé.")}</p>}
            {participatingEvents.map((event) => (
              <Link
                key={event.id}
                href={`/evenements/${event.id}`}
                onClick={() => setMenuOpen(false)}
                className="group flex items-center justify-between rounded-md p-3 transition hover:bg-white/5"
              >
                <span className="block text-left text-sm font-medium text-white">{event.title}</span>
                <span className="ml-3 rounded-full bg-[#ff7a00] px-3 py-1 text-xs font-semibold text-black">{event.participants} {t("participants")}</span>
              </Link>
            ))}
          </div>

          {participatingEvents.length > 0 && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <p className="mb-2 text-xs font-black uppercase text-[#ff7a00]">Les plus participés</p>
              {participatingEvents.slice(0, 3).map((event, index) => (
                <Link key={event.id} href={`/evenements/${event.id}`} onClick={() => setMenuOpen(false)} className="flex items-center justify-between py-2 text-sm">
                  <span className="truncate pr-3">{index + 1}. {event.title}</span>
                  <span className="font-bold text-[#ff7a00]">{event.participants}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
