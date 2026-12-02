import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://kinlive.cd";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/superadmin/",
          "/organisateur/",
          "/verificateur/",
          "/connexion/",
          "/live/",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
