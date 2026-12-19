import { cloud, studio, client } from "../../cloud";
import { admin, db } from "../../db";
import { readFile } from "fs/promises";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (cloud) {
    if (!/^[a-f0-9]{64}$/.test(id)) return new Response(null, { status: 404 });
    const api = (await studio()) || client();
    const { data, error } = await api.storage
      .from("studio")
      .download(id + ".webp");
    if (error) return new Response(null, { status: 404 });
    return new Response(data, {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private,no-store",
      },
    });
  }
  const row = db.prepare("select status from photos where id=?").get(id);
  if (
    !/^[a-f0-9]{64}$/.test(id) ||
    !row ||
    (row.status !== "Published" && !(await admin()))
  )
    return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await readFile("data/" + id + ".webp")), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private,no-store",
    },
  });
}
