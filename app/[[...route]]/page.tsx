import { cloud } from "../cloud";
import { photos, settings, admin } from "../db";
import Gallery from "../gallery";
import Editor from "../editor";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ route?: string[] }> };
export async function generateMetadata({ params }: Props) {
  const [page, id] = (await params).route || [];
  const p =
    page === "photo" ? (await photos()).find((x) => x.id === id) : undefined;
  return {
    title: [p?.title || page, (await settings()).name]
      .filter(Boolean)
      .join(" — "),
    description: p?.alt || (await settings()).tagline,
    robots: { index: page !== "admin" },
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
      !s.categories.split(",").includes(decodeURIComponent(id)))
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
