import { cookies } from "next/headers";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { client, cloud } from "../../../cloud";
import { db } from "../../../db";

function reply(status: number, message: string) {
  return Response.json(
    { message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(status === 429 ? { "Retry-After": "60" } : {}),
      },
    },
  );
}
export async function POST(request: Request) {
  const h = request.headers;
  const secure =
    h.get("x-forwarded-proto") === "https" ||
    new URL(request.url).protocol === "https:";
  const origin = h.get("origin");
  if (
    !origin ||
    origin !== (secure ? "https://" : "http://") + h.get("host") ||
    h.get("content-type")?.split(";")[0] !== "application/json"
  )
    return reply(403, "Reload the sign-in page and try again.");
  if (!cloud && process.env.DEMO_PREVIEW === "true")
    return reply(404, "Studio unavailable.");
  const input = await request.json().catch(() => null);
  if (
    typeof input?.password !== "string" ||
    !input.password ||
    input.password.length > 5000 ||
    (cloud && (typeof input.email !== "string" || !input.email.trim()))
  )
    return reply(400, "Check the required fields.");
  const ip = (h.get("x-real-ip") || "local") + "login";
  db.prepare("delete from attempts where t<?").run(Date.now() - 60000);
  const limited = () =>
    reply(429, "Too many attempts. Wait one minute and try again.");
  if (
    Number(
      db.prepare("select count(*) n from attempts where ip=?").get(ip)?.n,
    ) >= 6
  )
    return limited();
  db.prepare("insert into attempts values(?,?)").run(ip, Date.now());
  const opts = {
    httpOnly: true,
    sameSite: "strict" as const,
    secure,
    path: "/",
  };
  const jar = await cookies();
  const unavailable = () =>
    reply(
      503,
      "The studio is temporarily unavailable. Please try again shortly.",
    );
  try {
    if (cloud) {
      const { data, error } = await client().auth.signInWithPassword({
        email: input.email.trim(),
        password: input.password,
      });
      if (error?.status === 429) return limited();
      if (error && (!error.status || error.status >= 500)) return unavailable();
      if (error || !data.session)
        return reply(401, "Incorrect email or password. Please try again.");
      const access = await client(data.session.access_token).rpc(
        "has_studio_access",
      );
      if (access.error) return unavailable();
      if (access.data !== true)
        return reply(403, "This account does not have studio access.");
      jar.set("studio", data.session.access_token, {
        ...opts,
        maxAge: data.session.expires_in,
      });
    } else {
      const pw = process.env.ADMIN_PASSWORD;
      if (!pw || pw.length < 16) return unavailable();
      const digest = (value: string) =>
        createHash("sha256").update(value).digest();
      if (!timingSafeEqual(digest(pw), digest(input.password)))
        return reply(401, "Incorrect password. Please try again.");
      const token = randomUUID();
      db.prepare("insert into sessions values(?,?)").run(
        token,
        Date.now() + 28800000,
      );
      jar.set("session", token, { ...opts, maxAge: 28800 });
    }
    return reply(200, "Signed in");
  } catch {
    return unavailable();
  }
}
