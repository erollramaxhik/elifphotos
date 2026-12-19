"use client";
import UploadPanel from "./upload-panel";
import Music from "./music";
import { Music2, LoaderCircle, CircleAlert } from "lucide-react";
import { useState, useRef, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Aperture,
  ArrowUpRight,
  Images,
  Layers,
  SlidersHorizontal,
  LogOut,
  Upload,
  Search,
  Heart,
  Star,
  X,
  Check,
  Plus,
  Eye,
  EyeOff,
  ArrowRight,
  LockKeyhole,
  Pencil,
  Trash2,
} from "lucide-react";
import type { Photo, defaults } from "./db";
import { act } from "./actions";
import "./studio.css";
const states = ["Published", "Draft", "Private", "Archived"];
const src = (p: Photo, full = false) =>
  p.id.length === 1
    ? full
      ? "/" + p.id + ".jpg"
      : "/t" + p.id + ".webp"
    : "/media/" + p.id + (full ? "" : "?preview=1");
const pages = ["Library", "Collections", "Music", "Settings"];
function StudioImage({
  photo,
  full = false,
}: {
  photo: Photo;
  full?: boolean;
}) {
  const [state, set] = useState("loading");
  return (
    <div className={full ? "largePhoto" : "smallPhoto"}>
      {state === "loading" && (
        <LoaderCircle aria-label="Loading photo" className="studioSpinner" />
      )}
      {state === "failed" ? (
        <span>Preview unavailable</span>
      ) : (
        <img
          src={src(photo, full)}
          alt={photo.alt}
          loading={full ? "eager" : "lazy"}
          onLoad={() => set("ready")}
          onError={() => set("failed")}
        />
      )}
    </div>
  );
}
export default function Editor({
  cloud,
  ok,
  list,
  s,
}: {
  cloud: boolean;
  ok: boolean;
  list: Photo[];
  s: typeof defaults;
}) {
  const [tab, page] = useState(0),
    [filter, choose] = useState("All"),
    [category, group] = useState(""),
    [q, search] = useState(""),
    [sort, order] = useState("Display order");
  const [panel, show] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(""),
    [notice, notify] = useState(""),
    [visible, reveal] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const router = useRouter(),
    [refreshing, transition] = useTransition();
  const cats = s.categories.split(","),
    photo = list.find((p) => p.id === panel);
  const matches = list.filter(
    (p) =>
      (filter === "All" ||
        (filter === "Featured" ? p.featured : p.status === filter)) &&
      (!category || category === p.category) &&
      [p.title, p.alt, p.story, p.category, p.details]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  if (sort === "Title") matches.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "Most liked") matches.sort((a, b) => b.total - a.total);
  useEffect(() => {
    if (panel) modal.current?.showModal();
    else modal.current?.close();
  }, [panel]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(""), 3500);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  function reset() {
    search("");
    choose("All");
    group("");
  }
  function open(id: string) {
    warn("");
    notify("");
    show(id);
  }
  function change(i: number) {
    page(i);
    reset();
    warn("");
    notify("");
  }
  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = form.elements.namedItem("password") as HTMLInputElement;
    const body = JSON.stringify(Object.fromEntries(new FormData(form)));
    warn("");
    wait("Signing in…");
    try {
      const response = await fetch("/api/studio/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(30000),
      });
      const result = await response.json();
      if (response.ok) {
        wait("Opening studio…");
        window.location.replace("/admin");
        return;
      }
      warn(result.message || "Unable to sign in. Please try again.");
      if (response.status === 401) {
        password.value = "";
        reveal(false);
        password.focus();
      }
    } catch {
      warn("Unable to reach the studio. Check your connection and try again.");
    }
    wait("");
  }
  function submitForm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(
      e.currentTarget,
      (e.nativeEvent as SubmitEvent).submitter,
    );
    void save(form);
  }
  async function save(f: FormData) {
    warn("");
    notify("");
    const op = f.get("op");
    wait(
      op === "logout"
        ? "Signing out…"
        : op === "deleteCollection"
          ? "Removing…"
          : op === "collection" && panel === "new"
            ? "Creating…"
            : "Saving…",
    );
    try {
      const e = await act(f);
      if (e) {
        warn(e);
        return;
      }
      if (op === "music") notify("Music saved");
      else if (op === "logout") change(0);
      else if (op === "collection" && panel === "new") {
        change(1);
        notify("Collection created · " + f.get("collection"));
      } else if (op === "deleteCollection") notify("Collection removed");
      else
        notify(
          op === "edit"
            ? "Photograph saved"
            : op === "collection"
              ? "Collections updated"
              : "Settings saved",
        );
      show("");
    } catch {
      warn("Unable to save. Check your connection and try again.");
    } finally {
      wait("");
    }
  }
  const feedback = error && (
    <div className="alert" role="alert">
      <CircleAlert aria-hidden="true" />
      {error}
    </div>
  );
  const submit = (op: string, text: string) => (
    <button className="primary" name="op" value={op} disabled={!!busy}>
      <span aria-live="polite">{busy || text}</span>
      {busy ? (
        <LoaderCircle className="studioSpinner" aria-hidden="true" />
      ) : op === "login" ? (
        <ArrowRight />
      ) : (
        <Check />
      )}
    </button>
  );
  const brand = (
    <a className="signature" href="/">
      <Aperture />
      {s.name}
    </a>
  );
  if (!ok)
    return (
      <div className="studio signin">
        <div className="cover">{brand}</div>
        <div className="gate">
          <form
            method="post"
            action="/api/studio/login"
            onSubmit={login}
            aria-busy={!!busy}
            onInput={() => warn("")}
          >
            <LockKeyhole />
            <span className="eyebrow">Private studio</span>
            <h1>Welcome back</h1>
            {cloud && (
              <label>
                Email
                <input
                  type="email"
                  readOnly={!!busy}
                  placeholder="you@example.com"
                  autoComplete="username"
                  required
                  name="email"
                />
              </label>
            )}
            <label>
              Password
              <div className="field">
                <input
                  autoComplete="current-password"
                  readOnly={!!busy}
                  required
                  name="password"
                  type={visible ? "text" : "password"}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  disabled={!!busy}
                  onClick={() => reveal(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </label>
            {feedback}
            {submit("login", "Sign in")}
            <a href="/">
              Return to portfolio <ArrowUpRight />
            </a>
          </form>
        </div>
      </div>
    );
  return (
    <div className="studio shell">
      <aside>
        {brand}
        <div className="routes">
          {[Images, Layers, Music2, SlidersHorizontal].map((Icon, i) => (
            <button
              key={i}
              disabled={!!busy}
              aria-current={tab === i ? "page" : undefined}
              onClick={() => change(i)}
            >
              <Icon />
              {pages[i]}
            </button>
          ))}
        </div>
        <div className="bottom">
          <a href="/" target="_blank" rel="noopener">
            View portfolio <ArrowUpRight />
          </a>
          <form onSubmit={submitForm}>
            <button
              disabled={!!busy}
              name="op"
              value="logout"
              aria-label="Sign out"
            >
              {busy === "Signing out…" ? (
                <LoaderCircle className="studioSpinner" />
              ) : (
                <LogOut />
              )}
              <span>{busy === "Signing out…" ? busy : "Sign out"}</span>
            </button>
          </form>
        </div>
      </aside>
      <div className="workspace">
        <div className="heading">
          <div>
            <span className="eyebrow">Photography studio</span>
            <h1>
              {["Photo library", "Collections", "Music", "Site settings"][tab]}
            </h1>
          </div>
          {tab < 2 && (
            <div className="libraryActions">
              {tab === 0 && (
                <button className="newCollection" onClick={() => open("new")}>
                  <Plus />
                  New collection
                </button>
              )}
              <button
                className="primary"
                onClick={() => open(tab ? "new" : "upload")}
              >
                {tab ? <Plus /> : <Upload />}
                {tab ? "New collection" : "Upload"}
              </button>
            </div>
          )}
        </div>
        {refreshing && !panel ? (
          <div role="status" className="toast">
            <LoaderCircle className="studioSpinner" />
            Updating library…
          </div>
        ) : (
          notice && (
            <div role="status" className="toast">
              <Check />
              {notice}
            </div>
          )
        )}
        {!panel && feedback}
        {tab === 0 ? (
          <>
            <div className="filters">
              {["All", ...states, "Featured"].map((x) => (
                <button
                  key={x}
                  aria-pressed={filter === x}
                  onClick={() => choose(x)}
                >
                  {x}{" "}
                  <span>
                    {
                      list.filter(
                        (p) =>
                          x === "All" ||
                          (x === "Featured" ? p.featured : p.status === x),
                      ).length
                    }
                  </span>
                </button>
              ))}
            </div>
            <div className="bar">
              <div className="field">
                <Search />
                <input
                  type="search"
                  placeholder="Search photographs"
                  aria-label="Search library"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
              </div>
              <select
                aria-label="Collection filter"
                value={category}
                onChange={(e) => group(e.target.value)}
              >
                <option value="">All collections</option>
                {cats.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select
                aria-label="Sort"
                value={sort}
                onChange={(e) => order(e.target.value)}
              >
                {["Display order", "Title", "Most liked"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <div className="tiles">
              {matches.map((p) => (
                <button
                  key={p.id}
                  className="tile"
                  aria-label={"Edit " + p.title}
                  onClick={() => open(p.id)}
                >
                  <div className="thumb">
                    <StudioImage photo={p} />
                    <span className={"flag " + p.status}>{p.status}</span>
                    {!!p.featured && <Star aria-label="Featured" />}
                  </div>
                  <div className="caption">
                    <strong>{p.title}</strong>
                    <span>{p.category}</span>
                    <i>
                      <Heart />
                      {p.total}
                    </i>
                  </div>
                </button>
              ))}
            </div>
            {!matches.length && (
              <div className="empty">
                No matching photographs.{" "}
                <button onClick={reset}>Clear filters</button>
              </div>
            )}
          </>
        ) : tab === 1 ? (
          <div className="tiles">
            {cats.map((c) => {
              const a = list.filter((p) => p.category === c);
              return (
                <div key={c} className="collection">
                  <button
                    className="tile"
                    onClick={() => {
                      change(0);
                      group(c);
                    }}
                  >
                    <div className="thumb">
                      {a[0] ? (
                        <StudioImage key={a[0].id} photo={a[0]} />
                      ) : (
                        <Layers />
                      )}
                    </div>
                    <div className="caption">
                      <strong>{c}</strong>
                      <span>{a.length} photographs</span>
                    </div>
                  </button>
                  <button
                    aria-label={"Rename " + c}
                    onClick={() => open("cat:" + c)}
                  >
                    <Pencil />
                  </button>
                </div>
              );
            })}
          </div>
        ) : tab === 2 ? (
          <Music s={s} key={s.track} save={save} busy={busy} />
        ) : (
          <form onSubmit={submitForm} className="prefs">
            <h2>Homepage slideshow</h2>
            <label className="toggle">
              Start slideshow automatically
              <input
                name="slideAuto"
                type="checkbox"
                defaultChecked={!!s.slideAuto}
              />
            </label>
            <label>
              Seconds between photos
              <input
                name="slideSeconds"
                type="number"
                min="2"
                max="120"
                required
                defaultValue={s.slideSeconds}
              />
            </label>
            <label>
              Homepage photo treatment
              <select name="heroLook" defaultValue={s.heroLook}>
                <option value="Natural">Natural · no effects</option>
                <option value="Subtle">Subtle · soft color</option>
                <option value="Cinematic">Cinematic · color and light sweep</option>
              </select>
            </label>
            <label>
              Play icon tooltip
              <input
                name="startLabel"
                required
                maxLength={24}
                defaultValue={s.startLabel}
              />
            </label>
            <div className="pair">
              <label>
                Main button text
                <input
                  name="heroLabel"
                  required
                  maxLength={32}
                  defaultValue={s.heroLabel}
                />
              </label>
              <label>
                Button action
                <select name="heroTarget" defaultValue={s.heroTarget}>
                  <option value="photo">Open photograph</option>
                  <option value="explore">Explore gallery</option>
                  <option value="collections">View collections</option>
                  <option value="play">Start slideshow</option>
                </select>
              </label>
            </div>
            <span>
              Visitors who prefer reduced motion can start the slideshow
              manually. Music has separate playback settings.
            </span>
            <h2>Portfolio details</h2>
            <label>
              Website name
              <input name="name" required defaultValue={s.name} />
            </label>
            <label>
              Tagline
              <input name="tagline" defaultValue={s.tagline} />
            </label>
            <label>
              About Elif
              <textarea rows={5} name="about" defaultValue={s.about} />
            </label>
            <label>
              Contact email
              <input type="email" name="email" defaultValue={s.email} />
            </label>
            <h2>Visitor experience</h2>
            <label>
              Motion
              <select name="motion" defaultValue={s.motion}>
                {["Minimal", "Balanced", "Cinematic", "Immersive"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {(["likes", "favorites"] as const).map((k) => (
              <label className="toggle" key={k}>
                {k === "likes" ? "Photo likes" : "Favorites"}
                <input type="checkbox" name={k} defaultChecked={!!s[k]} />
              </label>
            ))}
            {submit("settings", "Save settings")}
          </form>
        )}
      </div>
      <dialog
        ref={modal}
        aria-labelledby="panel-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else open("");
        }}
      >
        <div className="dialogHead">
          <h2 id="panel-title">
            {photo
              ? "Edit photograph"
              : panel === "upload"
                ? "Upload photographs"
                : panel === "new"
                  ? "New collection"
                  : "Edit collection"}
          </h2>
          <button disabled={!!busy} aria-label="Close" onClick={() => open("")}>
            <X />
          </button>
        </div>
        {panel === "upload" ? (
          <UploadPanel
            cats={cats}
            initial={category || cats[0]}
            busy={busy}
            wait={wait}
            finish={(count, c) => {
              transition(() => router.refresh());
              change(0);
              choose("Draft");
              group(c);
              show("");
              notify(
                count +
                  (count === 1 ? " draft saved · " : " drafts saved · ") +
                  c,
              );
            }}
          />
        ) : (
          panel && (
            <form key={panel} onSubmit={submitForm}>
              {photo ? (
                <>
                  <StudioImage photo={photo} full />
                  <input type="hidden" name="id" value={photo.id} />
                  <label>
                    Title
                    <input required name="title" defaultValue={photo.title} />
                  </label>
                  <div className="pair">
                    <label>
                      Collection
                      <select name="category" defaultValue={photo.category}>
                        {cats.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Status
                      <select name="status" defaultValue={photo.status}>
                        {states.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="toggle">
                    Feature on homepage
                    <input
                      type="checkbox"
                      name="featured"
                      defaultChecked={!!photo.featured}
                    />
                  </label>
                  <label>
                    Alt text
                    <textarea name="alt" required defaultValue={photo.alt} />
                  </label>
                  <label>
                    Story
                    <textarea
                      rows={3}
                      name="story"
                      defaultValue={photo.story}
                    />
                  </label>
                  <label>
                    Camera & capture details
                    <textarea name="details" defaultValue={photo.details} />
                  </label>
                  <label>
                    Display order
                    <input
                      type="number"
                      required
                      name="rank"
                      defaultValue={photo.rank}
                    />
                  </label>
                  {feedback}
                  {submit("edit", "Save photograph")}
                </>
              ) : (
                <>
                  <input type="hidden" name="previous" value={panel.slice(4)} />
                  <label>
                    Collection name
                    <input
                      name="collection"
                      required
                      maxLength={80}
                      defaultValue={panel.slice(4)}
                    />
                  </label>
                  {panel === "new" ? (
                    <span>
                      Upload drafts here or assign existing photos in the
                      library. The collection appears on your site once it has a
                      published photo.
                    </span>
                  ) : (
                    <span>Renaming updates all assigned photographs.</span>
                  )}
                  {feedback}
                  {submit("collection", "Save collection")}
                  {panel !== "new" &&
                    cats.length > 1 &&
                    !list.some((p) => p.category === panel.slice(4)) && (
                      <button
                        disabled={!!busy}
                        name="op"
                        value="deleteCollection"
                      >
                        {busy === "Removing…" ? (
                          <LoaderCircle className="studioSpinner" />
                        ) : (
                          <Trash2 />
                        )}
                        Remove empty collection
                      </button>
                    )}
                </>
              )}
            </form>
          )
        )}
      </dialog>
    </div>
  );
}
