import { readFile } from "node:fs/promises";
import { admin, settings } from "../db";
import { client, cloud, studio } from "../cloud";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const { audio, track } = await settings();
  if (
    !/^music\/[a-f0-9-]+\.(mp3|m4a|wav|ogg)$/.test(track) ||
    (!audio && !(await admin()))
  )
    return new Response(null, { status: 404 });
  const type = track.endsWith(".m4a")
    ? "audio/mp4"
    : track.endsWith(".mp3")
      ? "audio/mpeg"
      : track.endsWith(".wav")
        ? "audio/wav"
        : "audio/ogg";
  const range = req.headers.get("range");
  if (cloud) {
    const api = audio ? client() : await studio();
    if (!api) return new Response(null, { status: 404 });
    const { data, error } = await api.storage
      .from("studio")
      .createSignedUrl(track, 120);
    if (error) return new Response(null, { status: 404 });
    const upstream = await fetch(data.signedUrl, {
      headers: range ? { Range: range } : {},
      cache: "no-store",
    });
    const headers = new Headers({
      "Content-Type": type,
      "Cache-Control": "private,no-store",
      "Accept-Ranges": "bytes",
    });
    for (const key of ["content-length", "content-range"])
      if (upstream.headers.has(key))
        headers.set(key, upstream.headers.get(key)!);
    return new Response(upstream.body, { status: upstream.status, headers });
  }
  const bytes = await readFile("data/" + track);
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  const start = m
    ? m[1]
      ? Number(m[1])
      : Math.max(0, bytes.length - Number(m[2]))
    : 0;
  const end =
    m?.[1] && m[2] ? Math.min(+m[2], bytes.length - 1) : bytes.length - 1;
  if (start > end)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": "bytes */" + bytes.length },
    });
  return new Response(new Uint8Array(bytes.subarray(start, end + 1)), {
    status: m ? 206 : 200,
    headers: {
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private,no-store",
      "Content-Length": String(end - start + 1),
      ...(m
        ? { "Content-Range": "bytes " + start + "-" + end + "/" + bytes.length }
        : {}),
    },
  });
}
