import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { cookies } from "next/headers";
import LocaleProvider from "./components/LocaleProvider";
import type { Locale } from "./lib/translations";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://kinlive.cd"),
  title: {
    default: "Kinlive.cd — Billets et événements en direct à Kinshasa",
    template: "%s | Kinlive.cd",
  },
  description: "Achetez vos billets et suivez les concerts, matchs, festivals et événements en direct à Kinshasa sur Kinlive.cd.",
  keywords: ["Kinlive", "événements Kinshasa", "billets Kinshasa", "concert RDC", "streaming live RDC", "billetterie RDC"],
  alternates: { canonical: "/" },
  authors: [{ name: "Kinlive.cd" }],
  creator: "Kinlive.cd",
  publisher: "Kinlive.cd",
  applicationName: "Kinlive",
  category: "Entertainment",
  openGraph: {
    type: "website",
    locale: "fr_CD",
    url: "/",
    siteName: "Kinlive.cd",
    title: "Kinlive.cd — Billets et événements en direct à Kinshasa",
    description: "Achetez vos billets et suivez les événements en direct sur Kinlive.cd.",
    images: [{ url: "/kinlive-yellow.png", width: 180, height: 180, alt: "Kinlive.cd" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kinlive.cd — Événements à Kinshasa",
    description: "Billetterie et diffusion en direct des meilleurs événements de Kinshasa.",
    images: ["/kinlive-yellow.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  icons: {
    icon: "/kinlive-yellow.png",
    apple: "/kinlive-yellow.png",
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const cookieStore = await cookies();
  const savedLocale = cookieStore.get("kinlive-locale")?.value;
  const initialLocale: Locale = ["fr", "en", "es", "ar", "zh"].includes(savedLocale || "")
    ? (savedLocale as Locale)
    : "fr";

  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": "https://kinlive.cd/#organization",
                  name: "Kinlive.cd",
                  url: "https://kinlive.cd",
                  logo: "https://kinlive.cd/kinlive-yellow.png",
                  email: "contact@kinlive.cd",
                  areaServed: { "@type": "Country", name: "République démocratique du Congo" },
                  address: { "@type": "PostalAddress", addressLocality: "Kinshasa", addressCountry: "CD" },
                },
                {
                  "@type": "WebSite",
                  "@id": "https://kinlive.cd/#website",
                  url: "https://kinlive.cd",
                  name: "Kinlive.cd",
                  inLanguage: "fr-CD",
                  publisher: { "@id": "https://kinlive.cd/#organization" },
                  potentialAction: {
                    "@type": "SearchAction",
                    target: "https://kinlive.cd/evenements?q={search_term_string}",
                    "query-input": "required name=search_term_string",
                  },
                },
              ],
            }),
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <LocaleProvider initialLocale={initialLocale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
