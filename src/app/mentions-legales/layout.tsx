import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mentions légales",
  description: "Informations légales concernant la plateforme Kinlive.cd en République démocratique du Congo.",
  alternates: { canonical: "/mentions-legales" },
};

export default function MentionsLegalesLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
