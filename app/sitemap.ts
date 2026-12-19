import type { MetadataRoute } from "next";
import { photos, settings } from "./db";
import { origin } from "./site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [list, site] = await Promise.all([photos(), settings()]);
  const published = list.filter(
    (p) => p.status === "Published" && p.id.length > 1,
  );
  const categories = new Set(site.categories.split(","));
  const populated = new Set(published.map((p) => p.category));
  return [
    "/",
    "/explore",
    "/collections",
    "/about",
    "/privacy",
    ...(site.email.trim() ? ["/contact"] : []),
    ...Array.from(categories)
      .filter((name) => name && populated.has(name))
      .map((name) => "/collections/" + encodeURIComponent(name)),
    ...published.map((p) => "/photo/" + p.id),
  ].map((path) => ({ url: origin + path }));
}
