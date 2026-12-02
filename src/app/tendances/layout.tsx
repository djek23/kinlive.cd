import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Événements tendances",
  description: "Découvrez les événements les plus populaires et les billets les plus vendus sur Kinlive.cd à Kinshasa.",
  alternates: { canonical: "/tendances" },
};

export default function TendancesLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
