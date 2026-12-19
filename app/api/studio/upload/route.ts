import { cloud, studio, uploadCloud } from "../../../cloud";
import { admin, db, settings } from "../../../db";
import sharp from "sharp";
import exifr from "exifr";
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";

export async function POST(request: Request) {
  const h = request.headers;
  const secure =
    h.get("x-forwarded-proto") === "https" ||
    new URL(request.url).protocol === "https:";
  function fail(message: string, status: number) {
    return Response.json({ message }, { status });
  }
  if (
    h.get("origin") !== (secure ? "https://" : "http://") + h.get("host") ||
    !h.get("content-type")?.startsWith("multipart/form-data;")
  )
    return fail("Invalid upload request.", 403);
  if (!cloud && process.env.DEMO_PREVIEW === "true")
    return fail("Upload unavailable.", 403);
  const length = Number(h.get("content-length"));
  if (!length || length > 22 * 1024 * 1024)
    return fail("Choose a file up to 20 MB.", 413);
  const api = cloud ? await studio() : null;
  if (cloud ? !api : !(await admin()))
    return fail("Session expired. Sign in again.", 401);
  const f = await request.formData().catch(() => null);
  if (!f) return fail("Could not read upload.", 400);
  const category = String(f.get("category") || "");
  if (!(await settings()).categories.split(",").includes(category))
    return fail("Choose an existing collection.", 400);
  const message = await processPhoto(f, category, api);
  return message
    ? fail(message, message === "Duplicate image" ? 409 : 422)
    : Response.json({ ok: true }, { status: 201 });
}
async function processPhoto(
  f: FormData,
  category: string,
  api: Awaited<ReturnType<typeof studio>>,
) {
  const file = f.get("file");
  if (!(file instanceof File) || file.size > 20971520)
    return "Choose an image under 20 MB.";
  try {
    const b = Buffer.from(await file.arrayBuffer()),
      hash = createHash("sha256").update(b).digest("hex");
    if (!api && db.prepare("select id from photos where id=?").get(hash))
      return "Duplicate image";
    const img = sharp(b, { limitInputPixels: 60000000 });
    if (
      !["jpeg", "png", "webp", "heif"].includes(
        (await img.metadata()).format || "",
      )
    )
      return "Unsupported format";
    const meta = await exifr
      .parse(b, [
        "Model",
        "LensModel",
        "ISO",
        "FNumber",
        "FocalLength",
        "ExposureTime",
        "DateTimeOriginal",
      ])
      .catch(() => null);
    const display = await img
      .rotate()
      .resize({ width: 3200, withoutEnlargement: true })
      .webp({ quality: 92 })
      .toBuffer();
    if (api) {
      const error = await uploadCloud(
        api,
        hash,
        b,
        display,
        file.name,
        category,
        Object.entries(meta || {})
          .map(([k, v]) => k + " " + v)
          .join(" · "),
      );
      if (error) return error;
    } else {
      await writeFile("data/" + hash + ".webp", display);
      await writeFile("data/" + hash + ".original", b, {
        flag: "wx",
      }).catch((e) => {
        if (e.code !== "EEXIST") throw e;
      });
      db.prepare("insert into photos values(?,?,?,?,?,?,?,?,?)").run(
        hash,
        file.name,
        "",
        category,
        "",
        "Draft",
        0,
        0,
        Object.entries(meta || {})
          .map(([k, v]) => k + " " + v)
          .join(" · "),
      );
    }
  } catch {
    return "Image import failed.";
  }
  return "";
}
