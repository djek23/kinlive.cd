import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "À propos",
  description: "Découvrez Kinlive.cd, la plateforme congolaise de billetterie, streaming et promotion d'événements.",
  alternates: { canonical: "/a-propos" },
};

export default function AProposLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
