import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kinlive.cd",
    short_name: "Kinlive",
    description: "Événements, billets et live à Kinshasa",
    start_url: "/",
    display: "standalone",
    background_color: "#111111",
    theme_color: "#ff7a00",
    icons: [{ src: "/kinlive-yellow.png", sizes: "180x180", type: "image/png" }],
  };
}
