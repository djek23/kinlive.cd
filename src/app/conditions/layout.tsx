import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Conditions d'utilisation",
  description: "Consultez les conditions d'utilisation de Kinlive.cd concernant les billets, comptes organisateurs et paiements.",
  alternates: { canonical: "/conditions" },
};

export default function ConditionsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
