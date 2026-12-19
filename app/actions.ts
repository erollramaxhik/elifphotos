"use server";
import { cloud, client, studio, uploadCloud } from "./cloud";
import { admin, db, settings } from "./db";
import { cookies, headers } from "next/headers";
import { randomUUID, createHash, timingSafeEqual } from "crypto";
import sharp from "sharp";
import exifr from "exifr";
import { mkdir, writeFile } from "fs/promises";
import { revalidatePath } from "next/cache";
export async function act(f: FormData) {
  const get = (k: string) =>
    String(f.get(k) ?? "")
      .trim()
      .slice(0, 5000);
  const op = get("op"),
    id = get("id"),
    c = await cookies();
  if (!cloud && process.env.DEMO_PREVIEW === "true" && op !== "like")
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
      if (cloud) {
        const { data, error } = await client().auth.signInWithPassword({
          email: get("email"),
          password: String(f.get("password") || ""),
        });
        if (
          error ||
          !data.session ||
          !(await client(data.session.access_token).rpc("has_studio_access"))
            .data
        )
          return "Invalid credentials or no studio access.";
        c.set("studio", data.session.access_token, {
          ...opts,
          maxAge: data.session.expires_in,
        });
        revalidatePath("/", "layout");
        return "";
      }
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
        (await settings()).likes !== "on" ||
        (!cloud &&
          !db
            .prepare("select id from photos where id=? and status='Published'")
            .get(id))
      )
        return "Unavailable";
      const v = c.get("visitor")?.value || randomUUID();
      c.set("visitor", v, { ...opts, maxAge: 31536000 });
      if (cloud) {
        const { error } = await client().rpc("set_like", {
          photo_id: id,
          visitor_id: v,
          remove_like: !!get("remove"),
        });
        if (error) return "Like unavailable.";
      } else
        db.prepare(
          get("remove")
            ? "delete from likes where photo=? and visitor=?"
            : "insert or ignore into likes values(?,?)",
        ).run(id, v);
    }
  } else {
    const api = cloud ? await studio() : null;
    if (cloud ? !api : !(await admin())) return "Sign in again.";
    if (op === "logout") {
      c.delete("studio");
      db.prepare("delete from sessions where token=?").run(
        c.get("session")?.value || "",
      );
      c.delete("session");
    }
    if (op === "collection" || op === "deleteCollection") {
      const cats = (await settings()).categories.split(","),
        old = get("previous"),
        name = get("collection");
      if (old && !cats.includes(old))
        return "Refresh the library and try again.";
      if (op === "deleteCollection") {
        if (
          !old ||
          cats.length < 2 ||
          (!api && db.prepare("select 1 from photos where category=?").get(old))
        )
          return "Only empty collections can be removed.";
        cats.splice(cats.indexOf(old), 1);
      } else {
        if (
          !name ||
          name.length > 80 ||
          /[,/\\]/.test(name) ||
          [".", ".."].includes(name)
        )
          return "Choose a name without commas or slashes.";
        if (
          cats.some((c) => c !== old && c.toLowerCase() === name.toLowerCase())
        )
          return "That name is already in use.";
        if (old) cats[cats.indexOf(old)] = name;
        else cats.push(name);
      }
      if (api) {
        const { error } = await api.rpc("rename_collection", {
          old_name: old,
          expected: (await settings()).categories,
          replacement: op === "collection" ? name : "",
          updated: cats.join(","),
        });
        if (error) return "Unable to change collection. Refresh and try again.";
      } else {
        db.exec("begin immediate");
        try {
          if (old && op === "collection")
            db.prepare("update photos set category=? where category=?").run(
              name,
              old,
            );
          db.prepare(
            "insert or replace into settings values('categories',?)",
          ).run(cats.join(","));
          db.exec("commit");
        } catch (e) {
          db.exec("rollback");
          throw e;
        }
      }
    }
    const settingKeys = [
      "name",
      "email",
      "about",
      "tagline",
      "motion",
      "favorites",
      "likes",
    ];
    if (op === "music") {
      const file = f.get("song");
      let track = (await settings()).track;
      const volume = Number(get("volume"));
      if (!Number.isInteger(volume) || volume < 1 || volume > 100)
        return "Select a volume between 1 and 100.";
      if (file instanceof File && file.size) {
        if (file.size > 20971520) return "Audio files must be under 20 MB.";
        const bytes = Buffer.from(await file.arrayBuffer());
        const ext = file.name.split(".").pop()?.toLowerCase();
        const mime =
          ext === "m4a"
            ? "audio/mp4"
            : ext === "mp3"
              ? "audio/mpeg"
              : ext === "wav"
                ? "audio/wav"
                : ext === "ogg"
                  ? "audio/ogg"
                  : "";
        if (!mime) return "Choose an MP3, M4A, WAV or Ogg file.";
        try {
          const { parseBuffer } = await import("music-metadata");
          const { format } = await parseBuffer(
            bytes,
            { mimeType: mime },
            { skipCovers: true },
          );
          if (
            !format.sampleRate ||
            !format.numberOfChannels ||
            !(ext === "m4a"
              ? format.codec?.includes("AAC")
              : ext === "mp3"
                ? format.codec?.includes("Layer 3")
                : ext === "wav"
                  ? format.container === "WAVE"
                  : format.container === "Ogg")
          )
            return "Check the audio file format.";
        } catch {
          return "Could not read this audio file.";
        }
        track = "music/" + randomUUID() + "." + ext;
        if (api) {
          const bucket = await api.storage.getBucket("studio");
          if (bucket.error) {
            const created = await api.storage.createBucket("studio", {
              public: false,
            });
            if (created.error) return "Private storage unavailable.";
          } else if (bucket.data.public) return "Storage must be private.";
          const { error } = await api.storage
            .from("studio")
            .upload(track, bytes, { contentType: mime });
          if (error) return "Audio upload failed.";
        } else {
          await mkdir("data/music", { recursive: true });
          await writeFile("data/" + track, bytes, { flag: "wx" });
        }
      }
      const values = {
        track,
        volume: String(volume),
        audio: get("audio") ? "on" : "",
        autoplay: get("autoplay") ? "on" : "",
        loop: get("loop") ? "on" : "",
        trackTitle: get("trackTitle"),
        credits: get("credits"),
      };
      if (api) {
        const { error } = await api
          .from("settings")
          .upsert(Object.entries(values).map(([k, v]) => ({ k, v })));
        if (error) return "Music settings could not be saved.";
      } else {
        db.exec("begin");
        try {
          for (const [k, v] of Object.entries(values))
            db.prepare("insert or replace into settings values(?,?)").run(k, v);
          db.exec("commit");
        } catch (e) {
          db.exec("rollback");
          throw e;
        }
      }
    }
    if (op === "settings") {
      if (!get("name")) return "Website name is required.";
      if (api) {
        const { error } = await api
          .from("settings")
          .upsert(settingKeys.map((k) => ({ k, v: get(k) })));
        if (error) return "Settings could not be saved.";
      } else
        for (const k of settingKeys)
          db.prepare("insert or replace into settings values(?,?)").run(
            k,
            get(k),
          );
    }
    if (
      op === "edit" &&
      (!get("title") ||
        !get("alt") ||
        !(await settings()).categories.split(",").includes(get("category")) ||
        !Number.isSafeInteger(Number(get("rank"))) ||
        !["Published", "Draft", "Private", "Archived"].includes(get("status")))
    )
      return "Check title, alt text, collection, order and status.";
    if (op === "edit" && api) {
      const { error } = await api
        .from("photos")
        .update({
          title: get("title"),
          alt: get("alt"),
          category: get("category"),
          story: get("story"),
          status: get("status"),
          rank: Number(get("rank")),
          featured: Number(!!get("featured")),
          details: get("details"),
        })
        .eq("id", id)
        .select("id")
        .single();
      if (error) return "Photograph could not be saved.";
    } else if (op === "edit")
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
            (await settings()).categories.split(",")[0],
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
            (await settings()).categories.split(",")[0],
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
    }
  }
  revalidatePath("/", "layout");
  return "";
}
