import { cloud, client, studio, cloudPhotos } from "./cloud";
import { cache } from "react";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { cookies } from "next/headers";
mkdirSync("data", { recursive: true });
export const db = new DatabaseSync("data/gallery.db");
db.exec(`pragma busy_timeout=5000;
create table if not exists photos(id text primary key,title text,alt text,category text,story text,status text,rank integer,featured integer,details text);
create table if not exists likes(photo text references photos(id),visitor text,primary key(photo,visitor));
create table if not exists sessions(token text primary key,expires integer);
create table if not exists settings(k text primary key,v text);
create table if not exists attempts(ip text,t integer);`);
export const defaults = {
  name: "Elif Ibrahimi",
  tagline: "The extraordinary within the ordinary.",
  about:
    "Through Elif’s Lens is a photographic exploration of light, texture and place.",
  email: "",
  categories:
    "Nature & Landscapes,Street Photography,Architecture,Travel Photography,Macro Photography,Mixed Photography",
  likes: "on",
  favorites: "on",
  audio: "on",
  track: "",
  trackTitle: "",
  credits: "",
  loop: "on",
  volume: "35",
  autoplay: "",
  motion: "Balanced",
  slideSeconds: "6",
  heroLook: "Cinematic",
  slideAuto: "",
  startLabel: "Play",
  heroLabel: "View photograph",
  heroTarget: "photo",
};
export const settings = cache(async function settings() {
  if (cloud) {
    const { data, error } = await client().from("settings").select("*");
    if (error) throw Error("Cannot load site settings");
    return {
      ...defaults,
      ...Object.fromEntries(data.map((x) => [x.k, x.v])),
    } as typeof defaults;
  }
  return {
    ...defaults,
    ...Object.fromEntries(
      db
        .prepare("select * from settings")
        .all()
        .map((x) => [x.k, x.v]),
    ),
  } as typeof defaults;
});
const names = [
  "Still Waters",
  "First Light",
  "Glacial Blue",
  "Rush Hour",
  "White Space",
  "Salt Air",
  "In Bloom",
  "Highlands",
  "Red Passage",
  "Neon Haze",
];
const alt = [
  "A cabin reflected in an alpine lake beneath misty peaks",
  "Sunlight over a foggy field",
  "Glacier between mountain ranges",
  "Traffic between skyscrapers at dusk",
  "Angular white building against pale sky",
  "Waves on a pink beach",
  "Orange flowers against blue sky",
  "Clouds rolling over green hills",
  "Road through red cliffs",
  "Empty street lit by neon",
];
names.forEach((n, i) =>
  db
    .prepare("insert or ignore into photos values(?,?,?,?,?,?,?,?,?)")
    .run(
      String(i),
      n,
      alt[i],
      defaults.categories.split(",")[[0, 0, 0, 1, 2, 3, 4, 0, 3, 5][i]],
      "",
      "Published",
      [0, 7, 6, 2, 3, 5, 8, 1, 4, 9].indexOf(i),
      Number([0, 7, 3, 5, 8].includes(i)),
      "",
    ),
);
export type Photo = {
  id: string;
  title: string;
  alt: string;
  category: string;
  story: string;
  status: string;
  rank: number;
  featured: number;
  details: string;
  total: number;
  liked: number;
};
export async function admin() {
  if (cloud) return !!(await studio());
  return !!db
    .prepare("select 1 from sessions where token=? and expires>?")
    .get((await cookies()).get("session")?.value || "", Date.now());
}
export async function photos(all = false) {
  if (cloud) return cloudPhotos(all);
  return db
    .prepare(
      `select *, (select count(*) from likes where photo=p.id) total,exists(select 1 from likes where photo=p.id and visitor=?) liked from photos p ${all ? "" : "where status='Published'"} order by rank,rowid desc`,
    )
    .all((await cookies()).get("visitor")?.value || "")
    .map((row) => ({ ...row })) as Photo[];
}
