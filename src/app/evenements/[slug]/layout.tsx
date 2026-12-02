import type { Metadata } from "next";

const events: Record<string, { title: string; description: string; place: string; image: string; startDate: string; endDate: string; price: string }> = {
  "afourban-festival": { title: "AfroUrban Festival", description: "Musique urbaine, danse et créations africaines à l'Académie des Beaux-Arts.", place: "Académie des Beaux-Arts", image: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=85", startDate: "2026-11-20T19:00:00+01:00", endDate: "2026-11-20T23:00:00+01:00", price: "25" },
  "fally-ipupa-live": { title: "Fally Ipupa — Live", description: "Une soirée live exceptionnelle avec Fally Ipupa au Stade des Martyrs.", place: "Stade des Martyrs", image: "https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1200&q=85", startDate: "2026-11-24T20:30:00+01:00", endDate: "2026-11-24T23:30:00+01:00", price: "20" },
  "kinshasa-comedy-night": { title: "Kinshasa Comedy Night", description: "Humoristes congolo-francophones réunis au Pullman Grand Hôtel.", place: "Pullman Grand Hôtel", image: "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=1200&q=85", startDate: "2026-11-28T18:30:00+01:00", endDate: "2026-11-28T22:00:00+01:00", price: "15" },
  "sommet-des-entrepreneurs": { title: "Sommet des Entrepreneurs", description: "Rencontres, conférences et opportunités pour les entrepreneurs de la RDC.", place: "FIKIN - Hall Central", image: "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=85", startDate: "2026-12-02T09:00:00+01:00", endDate: "2026-12-02T17:00:00+01:00", price: "10" },
  "dc-united-vs-as-vita": { title: "DC United vs AS Vita", description: "Affrontement majeur du championnat au Stade des Martyrs.", place: "Stade des Martyrs", image: "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=1200&q=85", startDate: "2026-12-06T15:00:00+01:00", endDate: "2026-12-06T17:30:00+01:00", price: "5" },
  "la-grace-en-concert": { title: "La Grâce en Concert", description: "Une célébration gospel inspirante au Cimetière de la Victoire.", place: "Cimetière de la Victoire", image: "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=85", startDate: "2026-12-12T16:00:00+01:00", endDate: "2026-12-12T20:00:00+01:00", price: "0" },
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const event = events[slug];
  if (!event) return { title: "Événement introuvable", robots: { index: false, follow: false } };
  return {
    title: `${event.title} — Billet et informations`,
    description: `${event.description} Achetez votre billet pour ${event.place} sur Kinlive.cd.`,
    alternates: { canonical: `/evenements/${slug}` },
    openGraph: { type: "website", title: `${event.title} | Kinlive.cd`, description: event.description, images: [{ url: event.image, width: 1200, height: 630, alt: event.title }] },
  };
}

export default async function EventLayout({ children, params }: Readonly<{ children: React.ReactNode; params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const event = events[slug];

  if (!event) return children;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description: event.description,
    image: event.image,
    startDate: event.startDate,
    endDate: event.endDate,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    location: { "@type": "Place", name: event.place, address: { "@type": "PostalAddress", addressLocality: "Kinshasa", addressCountry: "CD" } },
    organizer: { "@type": "Organization", name: "Kinlive.cd", url: "https://kinlive.cd" },
    offers: { "@type": "Offer", url: `https://kinlive.cd/evenements/${slug}`, price: event.price, priceCurrency: "USD", availability: "https://schema.org/InStock", validFrom: "2026-01-01T00:00:00+01:00" },
  };

  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />{children}</>;
}
