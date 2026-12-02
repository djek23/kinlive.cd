import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://kinlive.cd";

export default function sitemap(): MetadataRoute.Sitemap {
  const publicRoutes = [
    "",
    "/evenements",
    "/a-propos",
    "/tendances",
    "/conditions",
    "/confidentialite",
    "/mentions-legales",
  ];

  const eventRoutes = [
    "afourban-festival",
    "fally-ipupa-live",
    "kinshasa-comedy-night",
    "sommet-des-entrepreneurs",
    "dc-united-vs-as-vita",
    "la-grace-en-concert",
  ];

  return [
    ...publicRoutes.map((route, index) => ({
      url: `${siteUrl}${route}`,
      lastModified: new Date(),
      changeFrequency: index === 0 ? "daily" as const : "monthly" as const,
      priority: index === 0 ? 1 : route === "/evenements" ? 0.9 : 0.6,
    })),
    ...eventRoutes.map((slug) => ({
      url: `${siteUrl}/evenements/${slug}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
