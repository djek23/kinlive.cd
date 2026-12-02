import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description: "Découvrez comment Kinlive.cd collecte, protège et utilise les données personnelles des utilisateurs.",
  alternates: { canonical: "/confidentialite" },
};

export default function ConfidentialiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
