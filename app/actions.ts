"use server";
import { admin, db, defaults, settings } from "./db";
import { cookies, headers } from "next/headers";
import { randomUUID, createHash, timingSafeEqual } from "crypto";
import sharp from "sharp";
import exifr from "exifr";
import { writeFile } from "fs/promises";
import { revalidatePath } from "next/cache";
export async function act(f: FormData) {
  const get = (k: string) =>
    String(f.get(k) ?? "")
      .trim()
      .slice(0, 5000);
  const op = get("op"),
    id = get("id"),
    c = await cookies();
  if (process.env.DEMO_PREVIEW === "true" && op !== "like")
    return "Administration is disabled in this preview.";
  const opts = {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: (await headers()).get("x-forwarded-proto") === "https",
    path: "/",
  };
  if (op === "login" || op === "like") {
    const ip = (await headers()).get("x-real-ip") || "local";
    db.prepare("delete from attempts where t<?").run(Date.now() - 60000);
    if (
      Number(
        db.prepare("select count(*) n from attempts where ip=?").get(ip + op)
          ?.n,
      ) >= (op === "login" ? 6 : 40)
    )
      return "Please wait one minute.";
    db.prepare("insert into attempts values(?,?)").run(ip + op, Date.now());
    if (op === "login") {
      const pw = process.env.ADMIN_PASSWORD;
      const digest = (x: string) => createHash("sha256").update(x).digest();
      if (
        !pw ||
        pw.length < 16 ||
        !timingSafeEqual(digest(pw), digest(get("password")))
      )
        return "Sign-in unavailable or invalid password.";
      const token = randomUUID();
      db.prepare("insert into sessions values(?,?)").run(
        token,
        Date.now() + 28800000,
      );
      c.set("session", token, { ...opts, maxAge: 28800 });
    } else {
      if (
        settings().likes !== "on" ||
        !db
          .prepare("select id from photos where id=? and status='Published'")
          .get(id)
      )
        return "Unavailable";
      const v = c.get("visitor")?.value || randomUUID();
      c.set("visitor", v, { ...opts, maxAge: 31536000 });
      db.prepare(
        get("remove")
          ? "delete from likes where photo=? and visitor=?"
          : "insert or ignore into likes values(?,?)",
      ).run(id, v);
    }
  } else {
    if (!(await admin())) return "Sign in again.";
    if (op === "logout") {
      db.prepare("delete from sessions where token=?").run(
        c.get("session")?.value || "",
      );
      c.delete("session");
    }
    if (op === "settings") {
      if (!get("name") || !get("categories"))
        return "Name and categories required.";
      for (const k of Object.keys(defaults))
        db.prepare("insert or replace into settings values(?,?)").run(
          k,
          get(k),
        );
    }
    if (
      op === "edit" &&
      get("title") &&
      get("alt") &&
      ["Published", "Draft", "Private", "Archived"].includes(get("status"))
    )
      db.prepare(
        "update photos set title=?,alt=?,category=?,story=?,status=?,rank=?,featured=?,details=? where id=?",
      ).run(
        get("title"),
        get("alt"),
        get("category"),
        get("story"),
        get("status"),
        Number(get("rank")),
        Number(!!get("featured")),
        get("details"),
        id,
      );
    if (op === "upload") {
      const file = f.get("file");
      if (!(file instanceof File) || file.size > 20971520)
        return "Choose an image under 20 MB.";
      try {
        const b = Buffer.from(await file.arrayBuffer()),
          hash = createHash("sha256").update(b).digest("hex");
        if (db.prepare("select id from photos where id=?").get(hash))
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
        await img
          .rotate()
          .resize({ width: 3200, withoutEnlargement: true })
          .webp({ quality: 92 })
          .toFile("data/" + hash + ".webp");
        await writeFile("data/" + hash + ".original", b, { flag: "wx" }).catch(
          (e) => {
            if (e.code !== "EEXIST") throw e;
          },
        );
        db.prepare("insert into photos values(?,?,?,?,?,?,?,?,?)").run(
          hash,
          file.name,
          "",
          settings().categories.split(",")[0],
          "",
          "Draft",
          0,
          0,
          Object.entries(meta || {})
            .map(([k, v]) => k + " " + v)
            .join(" · "),
        );
      } catch {
        return "Image import failed.";
      }
    }
  }
  revalidatePath("/", "layout");
  return "";
}
