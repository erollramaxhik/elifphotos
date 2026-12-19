import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { cloud, client } from "../../cloud";
import { db, settings } from "../../db";
export async function POST(req: Request) {
  const h = req.headers,
    secure =
      h.get("x-forwarded-proto") === "https" ||
      new URL(req.url).protocol === "https:";
  if (
    h.get("origin") !== (secure ? "https://" : "http://") + h.get("host") ||
    h.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  const body = await req.json().catch(() => null);
  if (
    typeof body?.id !== "string" ||
    !/^(?:[0-9]|[a-f0-9]{64})$/.test(body.id) ||
    typeof body.liked !== "boolean"
  )
    return new Response(null, { status: 400 });
  const { id, liked } = body,
    jar = await cookies(),
    ip = (h.get("x-real-ip") || "local") + "like";
  db.prepare("delete from attempts where t<?").run(Date.now() - 60000);
  if (
    Number(
      db.prepare("select count(*) n from attempts where ip=?").get(ip)?.n,
    ) >= 40
  )
    return new Response(null, { status: 429 });
  db.prepare("insert into attempts values(?,?)").run(ip, Date.now());
  const visitor = jar.get("visitor")?.value || randomUUID();
  if (cloud) {
    const { error } = await client().rpc("set_like", {
      photo_id: id,
      visitor_id: visitor,
      remove_like: !liked,
    });
    if (error) return new Response(null, { status: 503 });
  } else {
    if (
      (await settings()).likes !== "on" ||
      !db
        .prepare("select id from photos where id=? and status='Published'")
        .get(id)
    )
      return new Response(null, { status: 404 });
    db.prepare(
      liked
        ? "insert or ignore into likes values(?,?)"
        : "delete from likes where photo=? and visitor=?",
    ).run(id, visitor);
  }
  jar.set("visitor", visitor, {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/",
    maxAge: 31536000,
  });
  return new Response(null, { status: 204 });
}
