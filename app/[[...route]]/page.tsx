import { cloud } from "../cloud";
import { photos, settings, admin } from "../db";
import Gallery from "../gallery";
import Editor from "../editor";
import { notFound } from "next/navigation";
import { origin, preview } from "../site";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ route?: string[] }> };
export async function generateMetadata({ params }: Props) {
  const [page, id] = (await params).route || [];
  const site = await settings();
  const p =
    page === "photo" ? (await photos()).find((x) => x.id === id) : undefined;
  return {
    title: [
      p?.title ||
        (page === "collections" && id ? decodeURIComponent(id) : page),
      site.name,
    ]
      .filter(Boolean)
      .join(" — "),
    description: p?.alt || site.tagline,
    alternates: {
      canonical:
        origin +
        (page && page !== "home" ? "/" + page : "/") +
        (id ? "/" + encodeURIComponent(decodeURIComponent(id)) : ""),
    },
    robots: {
      index:
        !preview &&
        page !== "admin" &&
        page !== "favorites" &&
        !(page === "contact" && !site.email.trim()) &&
        !(page === "photo" && id?.length === 1),
      follow: !preview && page !== "admin",
    },
  };
}
export default async function Page({ params }: Props) {
  const [page = "home", id = "", extra] = (await params).route || [];
  if (
    extra ||
    ![
      "home",
      "explore",
      "collections",
      "photo",
      "favorites",
      "about",
      "contact",
      "privacy",
      "admin",
    ].includes(page) ||
    (id && !["photo", "collections"].includes(page))
  )
    notFound();
  const s = await settings();
  if (page === "admin") {
    if (!cloud && process.env.DEMO_PREVIEW === "true") notFound();
    const ok = await admin();
    return (
      <Editor cloud={cloud} ok={ok} list={ok ? await photos(true) : []} s={s} />
    );
  }
  const list = ["about", "contact", "privacy"].includes(page)
    ? []
    : await photos();
  if (
    (page === "photo" && !list.some((x) => x.id === id)) ||
    (page === "collections" &&
      id &&
      (!s.categories.split(",").includes(decodeURIComponent(id)) ||
        !list.some((photo) => photo.category === decodeURIComponent(id))))
  )
    notFound();
  return (
    <Gallery
      key={page + id}
      page={page}
      id={decodeURIComponent(id)}
      list={list}
      s={s}
    />
  );
}
