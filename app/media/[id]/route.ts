import { cloud, studio, client } from "../../cloud";
import { admin, db } from "../../db";
import { readFile } from "fs/promises";
import sharp from "sharp";

const sizes = {
  "1": [840, 1260, 80],
  stage: [1920, 1920, 82],
} as const;

// IDs are content hashes. Cache only resized bytes, never access decisions.
const previews = new Map<string, Buffer>();
const limit = 32 * 1024 * 1024;
let used = 0;
function remember(key: string, image: Buffer) {
  if (image.length > limit || previews.has(key)) return;
  while (used + image.length > limit) {
    const first = previews.keys().next().value!;
    used -= previews.get(first)!.length;
    previews.delete(first);
  }
  previews.set(key, image);
  used += image.length;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const missing = () => new Response(null, { status: 404 });
  if (!/^[a-f0-9]{64}$/.test(id)) return missing();
  const variant = new URL(request.url).searchParams.get("preview");
  const size = variant === "1" || variant === "stage" ? sizes[variant] : null;
  const key = id + "-" + (size?.join("-") ?? "display");
  const etag = '"' + key + '"';
  const cached = previews.get(key);
  const unchanged = request.headers.get("if-none-match") === etag;
  const api = cloud ? (await studio()) || client() : null;
  if (api) {
    // Cold reads are authorized by Storage RLS. Warm reads must still check visibility.
    if (cached || unchanged) {
      const { data } = await api
        .from("photos")
        .select("id")
        .eq("id", id)
        .maybeSingle();
      if (!data) return missing();
    }
  } else {
    const row = db.prepare("select status from photos where id=?").get(id);
    if (!row || (row.status !== "Published" && !(await admin())))
      return missing();
  }
  const headers = {
    "Content-Type": "image/webp",
    "Cache-Control": "private, no-cache, must-revalidate",
    Vary: "Cookie",
    ETag: etag,
  };
  if (unchanged) return new Response(null, { status: 304, headers });
  let image = cached;
  if (!image) {
    if (api) {
      const { data, error } = await api.storage
        .from("studio")
        .download(id + ".webp");
      if (error) return missing();
      image = Buffer.from(await data.arrayBuffer());
    } else {
      image = await readFile("data/" + id + ".webp");
    }
    if (size) {
      const [width, height, quality] = size;
      const smaller = await sharp(image)
        .resize({ width, height, fit: "inside", withoutEnlargement: true })
        .webp({ quality })
        .toBuffer();
      if (smaller.length < image.length) image = smaller;
      remember(key, image);
    }
  }
  return new Response(new Uint8Array(image), { headers });
}
