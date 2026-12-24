import type { MetadataRoute } from "next";

const SITE = "https://inventa.scripta.web.id";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE}/app`, changeFrequency: "monthly", priority: 0.7 },
  ];
}
