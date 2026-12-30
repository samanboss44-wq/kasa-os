import type { MetadataRoute } from "next";
import { COMPARE_BASE_URL, COMPARE_ENTRIES } from "@/lib/compare-data";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${COMPARE_BASE_URL}/launch`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${COMPARE_BASE_URL}/compare`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${COMPARE_BASE_URL}/onboarding`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.75,
    },
  ];

  const comparisonRoutes: MetadataRoute.Sitemap = COMPARE_ENTRIES.map(
    (entry) => ({
      url: `${COMPARE_BASE_URL}/compare/${entry.slug}`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.85,
    })
  );

  return [...staticRoutes, ...comparisonRoutes];
}
