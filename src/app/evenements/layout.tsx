import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Événements à Kinshasa",
  description: "Découvrez les concerts, festivals, matchs, conférences et événements culturels à Kinshasa. Achetez vos billets sur Kinlive.cd.",
  alternates: { canonical: "/evenements" },
  openGraph: {
    title: "Événements à Kinshasa | Kinlive.cd",
    description: "Concerts, festivals, matchs et conférences à Kinshasa : réservez vos billets sur Kinlive.cd.",
  },
};

export default function EventsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
