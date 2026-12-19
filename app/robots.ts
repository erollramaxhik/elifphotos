import type { MetadataRoute } from "next";
import { origin, preview } from "./site";

export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  // Crawlers need to read the noindex response on preview and private pages.
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(preview ? {} : { sitemap: origin + "/sitemap.xml" }),
  };
}
