import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Photo } from "./db";

export const cloud = !!process.env.SUPABASE_URL;
export function client(token?: string) {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key?.startsWith("sb_publishable_"))
    throw Error("Check Supabase environment variables");
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    ...(token ? { accessToken: async () => token } : {}),
  });
}
export async function studio() {
  const token = (await cookies()).get("studio")?.value;
  if (!token) return null;
  const api = client(token);
  const { data, error } = await api.rpc("has_studio_access");
  return !error && data === true ? api : null;
}
export async function cloudPhotos(all: boolean) {
  const api = all ? await studio() : client();
  if (!api) return [];
  const visitor = (await cookies()).get("visitor")?.value;
  const [photos, likes] = await Promise.all([
    api
      .from("photos")
      .select("*")
      .order("rank")
      .order("created_at", { ascending: false }),
    api.rpc("like_stats", {
      visitor_id:
        visitor && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(visitor)
          ? visitor
          : null,
    }),
  ]);
  if (photos.error || likes.error) throw Error("Could not load portfolio");
  const counts = new Map<string, { total: number; liked: number }>(
    likes.data.map((r: Photo) => [
      r.id,
      { total: Number(r.total), liked: r.liked },
    ]),
  );
  return photos.data.map((p) => ({
    ...p,
    total: 0,
    liked: 0,
    ...counts.get(p.id),
  })) as Photo[];
}
export async function uploadCloud(
  api: ReturnType<typeof client>,
  id: string,
  original: Buffer,
  display: Buffer,
  title: string,
  category: string,
  details: string,
) {
  const existing = await api
    .from("photos")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (existing.error) return "Could not check the library.";
  if (existing.data) return "Duplicate image";
  const bucket = await api.storage.getBucket("studio");
  if (bucket.error) {
    const result = await api.storage.createBucket("studio", { public: false });
    if (result.error) return "Private storage unavailable.";
  } else if (bucket.data.public) return "Storage must be private.";
  for (const [extension, body] of [
    ["original", original],
    ["webp", display],
  ] as const) {
    const { error } = await api.storage
      .from("studio")
      .upload(id + "." + extension, body, {
        contentType:
          extension === "webp" ? "image/webp" : "application/octet-stream",
        upsert: false,
      });
    if (error && error.message !== "The resource already exists")
      return "Storage upload failed.";
  }
  const { error } = await api
    .from("photos")
    .insert({ id, title, category, details });
  return error ? "Could not save draft." : "";
}
