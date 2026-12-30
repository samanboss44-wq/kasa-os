import type { MetadataRoute } from "next";
import { COMPARE_BASE_URL } from "@/lib/compare-data";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/launch", "/compare", "/p/"],
        disallow: ["/api/", "/settings"],
      },
    ],
    sitemap: `${COMPARE_BASE_URL}/sitemap.xml`,
  };
}
