"use client";
import { Frame, ApertureLoader, PendingPhoto, Preview } from "./lens";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Aperture,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Menu,
  X,
  Bookmark,
  Share2,
  Pause,
  Play,
  Maximize,
  Minimize,
  LayoutGrid,
} from "lucide-react";
import type { Photo, defaults } from "./db";
import { Like } from "./like";
const src = (p: Photo, small = false) =>
  p.id.length === 1
    ? small
      ? "/t" + p.id + ".webp"
      : "/" + p.id + ".jpg"
    : "/media/" + p.id + (small ? "?preview=1" : "");
const num = (i: number) => String(i).padStart(2, "0");
function stage(photo: Photo) {
  return photo.id.length === 1
    ? { src: src(photo) }
    : {
        src: src(photo) + "?preview=stage",
        srcSet:
          src(photo, true) + " 840w, " + src(photo) + "?preview=stage 1920w",
        sizes: "100vw",
      };
}
// Favor colorful midtones. Keep monochrome frames neutral.
function accent(image: HTMLImageElement) {
  try {
    const sample = document.createElement("canvas");
    sample.width = 32;
    sample.height = 20;
    const ctx = sample.getContext("2d")!;
    ctx.drawImage(image, 0, 0, 32, 20);
    const { data } = ctx.getImageData(0, 0, 32, 20);
    let r = 0,
      g = 0,
      b = 0,
      total = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [x, y, z] = data.subarray(i, i + 3);
      const weight = Math.max(x, y, z) - Math.min(x, y, z);
      r += x * weight;
      g += y * weight;
      b += z * weight;
      total += weight;
    }
    const peak = Math.max(r, g, b);
    if (total > 640 * 8 && peak)
      return [r, g, b].map((v) => Math.round(40 + (215 * v) / peak)).join(" ");
  } catch {
    // Canvas reads may be blocked by browser privacy settings.
  }
  return "220 232 248";
}
export default function Gallery({
  list,
  s,
  page,
  id,
}: {
  list: Photo[];
  s: typeof defaults;
  page: string;
  id: string;
}) {
  const [fav, save] = useState<string[]>([]),
    [index, go] = useState(0),
    [menu, open] = useState(false),
    [mode, view] = useState("Masonry"),
    [play, run] = useState(false),
    [message, set] = useState(""),
    [zoom, magnify] = useState(false),
    [expanded, expand] = useState(false);
  const viewer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = viewer.current;
    if (!container) return;
    function sync() {
      expand(document.fullscreenElement === container);
      magnify(false);
      container?.scrollTo(0, 0);
    }
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const touch = useRef(0);
  const home = page === "home",
    movie = home || mode === "Cinema";
  const items = home
    ? list.filter((p) => p.featured)
    : page === "favorites"
      ? list.filter((p) => fav.includes(p.id))
      : page === "collections" && id
        ? list.filter((p) => p.category === id)
        : list;
  const n = items.length,
    i = index % n || 0,
    p = page === "photo" ? list.find((a) => a.id === id)! : items[i];
  const [[visible, prior], display] = useState(["", ""]),
    [failure, markFailed] = useState(""),
    [retry, again] = useState(0);
  const target = p?.id;
  const hero = useRef<HTMLElement>(null);
  const ready = useCallback(
    (image: HTMLImageElement) => {
      if (home && s.heroLook !== "Natural")
        hero.current?.style.setProperty("--accent-light", accent(image));
      display((state) => (state[0] === target ? state : [target, state[0]]));
      markFailed("");
    },
    [target, home, s.heroLook],
  );
  const failed = useCallback(() => {
    markFailed(target);
    run(false);
  }, [target]);
  const loading = visible !== target;
  useEffect(() => {
    if (!prior) return;
    const t = setTimeout(() => display(([id]) => [id, ""]), 1900);
    return () => clearTimeout(t);
  }, [prior, visible]);
  const last = items.find((a) => a.id === (loading ? visible : prior));
  const next =
    movie && play && n > 1 && !loading ? items[(i + 1) % n] : undefined;
  // Retain the same image nodes as they move from queued to current to prior.
  const frames = [p];
  if (movie && last && last !== p) frames.push(last);
  if (next && next !== last) frames.push(next);
  const frame = p && (
    <>
      {frames.map((photo) => (
        <div
          className={
            "film " +
            (photo === p
              ? loading
                ? "waiting"
                : "exposed"
              : photo === last
                ? "previous"
                : "waiting")
          }
          key={photo.id + ":" + retry}
          data-queued={photo === next || undefined}
          aria-hidden={photo !== p}
        >
          <Frame
            {...(movie ? stage(photo) : { src: src(photo) })}
            alt={photo === p ? p.alt : ""}
            passive={photo !== p}
            prior={photo === last && photo !== p}
            ready={ready}
            failed={failed}
            detail={!movie}
            zoom={expanded && zoom}
            onZoom={expanded ? () => magnify((value) => !value) : undefined}
          />
        </div>
      ))}
      {loading &&
        (failure === target ? (
          <div className="focusing failed" role="alert">
            <span>Photo unavailable</span>
            <button
              onClick={() => {
                markFailed("");
                again((x) => x + 1);
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <ApertureLoader title={p.title} />
        ))}
    </>
  );
  useEffect(() => {
    save(JSON.parse(localStorage.saved || "[]"));
    if (
      home &&
      s.slideAuto &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      run(true);
  }, [home, s.slideAuto]);
  useEffect(() => {
    if (!movie || !n) return;
    function key(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") go((x) => x + 1);
      if (e.key === "ArrowLeft") go((x) => x + n - 1);
      if (e.key === "Escape") view("Masonry");
    }
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
    };
  }, [n, movie]);
  useEffect(() => {
    const image =
      hero.current?.querySelector<HTMLImageElement>("[data-queued] img");
    if (!next || !image) return;
    let active = true;
    const decoded = image.decode().then(
      () => true,
      () => false,
    );
    const timer = setTimeout(
      async () => {
        const ok = await decoded;
        if (!active) return;
        if (ok) {
          display([next.id, target]);
          if (home && s.heroLook !== "Natural")
            hero.current?.style.setProperty("--accent-light", accent(image));
        }
        go((x) => x + 1);
      },
      (home ? Number(s.slideSeconds) : 6) * 1000,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [next, target, home, s.slideSeconds, s.heroLook]);
  function card(a: Photo, position: number) {
    return (
      <Link key={a.id} href={"/photo/" + a.id}>
        <Preview
          id={a.id}
          url={src(a, true)}
          alt={a.alt}
          priority={position < 3}
        />
        <span>{a.title}</span>
        <PendingPhoto />
      </Link>
    );
  }
  const nav = ["Home", "Explore", "Collections", "About", "Contact"];
  const j = list.indexOf(p);
  return (
    <>
      <header>
        <Link className="brand" href="/">
          <Aperture size={34} strokeWidth={1.45} />
          {s.name}
        </Link>
        <nav className={menu ? "visible" : ""}>
          {nav.map((x) => (
            <Link
              aria-current={page === x.toLowerCase() ? "page" : undefined}
              key={x}
              href={x === "Home" ? "/" : "/" + x.toLowerCase()}
            >
              {x}
              <PendingPhoto title={x} />
            </Link>
          ))}
        </nav>
        {s.favorites && (
          <Link className="favorites" aria-label="Favorites" href="/favorites">
            <Bookmark size={20} />
            <PendingPhoto title="favorites" />
            {fav.length || ""}
          </Link>
        )}
        <button className="menu" aria-label="Menu" onClick={() => open(!menu)}>
          {menu ? <X /> : <Menu />}
        </button>
      </header>
      {movie && p ? (
        <section
          className={"hero " + s.motion}
          ref={hero}
          onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            const d = e.changedTouches[0].clientX - touch.current;
            if (Math.abs(d) > 50) go(i + (d < 0 ? 1 : n - 1));
          }}
        >
          {frame}
          {home && visible && s.heroLook !== "Natural" && (
            <div
              aria-hidden="true"
              key={visible}
              className="heroLight"
              data-look={s.heroLook}
            />
          )}
          <article key={p.title}>
            <small>
              <em />
              {p.category}
            </small>
            <h1>{p.title}</h1>
            {home && s.heroTarget === "play" ? (
              <button className="discover" onClick={() => run(!play)}>
                {play ? "Pause slideshow" : s.heroLabel}
                {play ? <Pause size={18} /> : <Play size={18} />}
              </button>
            ) : (
              <Link
                className="discover"
                href={
                  home && s.heroTarget === "explore"
                    ? "/explore"
                    : home && s.heroTarget === "collections"
                      ? "/collections"
                      : "/photo/" + p.id
                }
              >
                {home ? s.heroLabel : "View photograph"}{" "}
                <ArrowUpRight size={18} />
                <PendingPhoto />
              </Link>
            )}
          </article>
          <div className="deck">
            <button aria-label="Previous" onClick={() => go(i + n - 1)}>
              <ArrowLeft />
            </button>
            <button aria-label="Next" onClick={() => go(i + 1)}>
              <ArrowRight />
            </button>
            <div className="count">
              {num(i + 1)}
              <div>
                <em style={{ width: ((i + 1) / n) * 100 + "%" }} />
              </div>
              {num(n)}
            </div>
            <button
              className="auto"
              aria-label={play ? "Pause" : home ? s.startLabel : "Play"}
              title={play ? "Pause" : home ? s.startLabel : "Play"}
              onClick={() => run(!play)}
            >
              {play ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <div className="strip">
              {items.map((a, k) => (
                <button
                  key={a.id}
                  aria-label={a.title}
                  aria-pressed={i === k}
                  onClick={() => go(k)}
                >
                  <Preview id={a.id} url={src(a, true)} alt="" />
                </button>
              ))}
            </div>
            {home ? (
              <Link aria-label="Explore gallery" href="/explore">
                <LayoutGrid />
                <PendingPhoto title="gallery" />
              </Link>
            ) : (
              <button aria-label="Exit cinema" onClick={() => view("Masonry")}>
                <X />
              </button>
            )}
          </div>
        </section>
      ) : (
        <main>
          {page === "photo" ? (
            <>
              <div ref={viewer} className={"viewer " + s.motion}>
                {frame}
                <button
                  aria-label={expanded ? "Exit fullscreen" : "Fullscreen"}
                  onClick={(e) =>
                    document.fullscreenElement
                      ? document.exitFullscreen()
                      : e.currentTarget.parentElement?.requestFullscreen()
                  }
                >
                  {expanded ? <Minimize /> : <Maximize />}
                </button>
              </div>
              <div className="tools">
                <Link
                  aria-label="Previous photograph"
                  href={"/photo/" + list[(j + n - 1) % n].id}
                >
                  <PendingPhoto />
                  <ArrowLeft />
                </Link>
                <Link
                  aria-label="Next photograph"
                  href={"/photo/" + list[(j + 1) % n].id}
                >
                  <PendingPhoto />
                  <ArrowRight />
                </Link>
                {s.likes && <Like key={p.id} photo={p} />}
                {s.favorites && (
                  <button
                    aria-label="Save"
                    aria-pressed={fav.includes(id)}
                    onClick={() => {
                      const a = fav.includes(id)
                        ? fav.filter((x) => x !== id)
                        : [...fav, id];
                      localStorage.saved = JSON.stringify(a);
                      save(a);
                    }}
                  >
                    <Bookmark />
                  </button>
                )}
                <button
                  aria-label="Share"
                  onClick={async () => {
                    await navigator.clipboard.writeText(location.href);
                    set("Link copied");
                  }}
                >
                  <Share2 />
                </button>
                {message}
              </div>
              <small>{p.category}</small>
              <h1>{p.title}</h1>
              <p>{p.story || p.alt}</p>
              <p>{p.details}</p>
              <div className="grid">
                {list
                  .filter((a) => a.category === p.category && a !== p)
                  .map(card)}
              </div>
            </>
          ) : (
            <>
              <h1>
                {id || page}
                {page === "favorites" ? " / " + n : ""}
              </h1>
              {page === "about" ? (
                <>
                  <small>{s.tagline}</small>
                  <p>{s.about}</p>
                </>
              ) : page === "contact" ? (
                s.email ? (
                  <a href={"mailto:" + s.email}>{s.email}</a>
                ) : (
                  <p>Contact information hasn’t been published yet.</p>
                )
              ) : page === "privacy" ? (
                <p>
                  This browser stores your favorites, volume and mute
                  preference. Likes use a random identifier stored in a cookie
                  for one year. We use short-lived request records to limit
                  repeated actions. Studio uses a session cookie that expires
                  with your sign-in.
                </p>
              ) : page === "collections" && !id ? (
                <div className="grid">
                  {s.categories.split(",").map((x, position) => {
                    const a = list.find((z) => z.category === x);
                    return (
                      a && (
                        <Link
                          key={x}
                          href={"/collections/" + encodeURIComponent(x)}
                        >
                          <Preview
                            id={a.id}
                            alt={a.alt}
                            url={src(a, true)}
                            priority={position < 3}
                          />
                          {x}
                          <PendingPhoto title={x} />
                        </Link>
                      )
                    );
                  })}
                </div>
              ) : n ? (
                <>
                  <div className="tools">
                    {["Masonry", "Cinema"].map((x) => (
                      <button
                        key={x}
                        aria-pressed={mode === x}
                        onClick={() => view(x)}
                      >
                        {x}
                      </button>
                    ))}
                  </div>
                  <div className="grid">{items.map(card)}</div>
                </>
              ) : (
                <p>No photographs here yet.</p>
              )}
            </>
          )}
        </main>
      )}
      {!(movie && p) && (
        <footer>
          {(page === "photo" ? [p] : items).some((a) => a.id.length === 1) && (
            <span>Demo photography · Unsplash</span>
          )}
          <Link href="/privacy">Privacy</Link>
        </footer>
      )}
    </>
  );
}
