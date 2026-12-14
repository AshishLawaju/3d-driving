import type { MetadataRoute } from "next";
import { siteUrl } from "@/content/seo";

// Only the home page is public. Add /simple here if that page is brought back.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteUrl, changeFrequency: "monthly", priority: 1 }];
}
