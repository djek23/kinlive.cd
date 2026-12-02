import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  await params;
  return {
    title: "Diffusion en direct",
    robots: { index: false, follow: false, nocache: true },
  };
}

export default function LiveLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
