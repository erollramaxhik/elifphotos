import { cloud, studio, client } from "../../cloud";
import { admin, db } from "../../db";
import { readFile } from "fs/promises";
import sharp from "sharp";
async function respond(bytes: Buffer, preview: boolean) {
  const image = preview
    ? await sharp(bytes)
        .resize({
          width: 840,
          height: 1260,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toBuffer()
    : bytes;
  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private,no-store",
    },
  });
}
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const preview = new URL(request.url).searchParams.get("preview") === "1";
  if (cloud) {
    if (!/^[a-f0-9]{64}$/.test(id)) return new Response(null, { status: 404 });
    const api = (await studio()) || client();
    const { data, error } = await api.storage
      .from("studio")
      .download(id + ".webp");
    if (error) return new Response(null, { status: 404 });
    return respond(Buffer.from(await data.arrayBuffer()), preview);
  }
  const row = db.prepare("select status from photos where id=?").get(id);
  if (
    !/^[a-f0-9]{64}$/.test(id) ||
    !row ||
    (row.status !== "Published" && !(await admin()))
  )
    return new Response(null, { status: 404 });
  return respond(await readFile("data/" + id + ".webp"), preview);
}
