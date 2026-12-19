"use client";
import { useState } from "react";
import type { Photo, defaults } from "./db";
import { act } from "./actions";
export default function Editor({
  ok,
  list,
  s,
}: {
  ok: boolean;
  list: Photo[];
  s: typeof defaults;
}) {
  const [msg, set] = useState(""),
    [q, search] = useState("");
  async function save(f: FormData) {
    set("Saving…");
    set((await act(f)) || "Saved");
  }
  const cats = s.categories.split(",");
  return (
    <main>
      <a href="/">← Portfolio</a>
      <h1>Studio</h1>
      <p role="status">{msg}</p>
      {!ok ? (
        <form action={save}>
          <input
            aria-label="Password"
            required
            type="password"
            name="password"
          />
          <button name="op" value="login">
            Sign in
          </button>
        </form>
      ) : (
        <>
          <form action={save}>
            <button name="op" value="logout">
              Sign out
            </button>
          </form>
          <p>
            {list.length} photographs · {cats.length} collections ·{" "}
            {list.reduce((a, p) => a + p.total, 0)} likes
          </p>
          {["Published", "Draft", "Private", "Archived"].map((x) => (
            <span key={x}>
              {x} {list.filter((p) => p.status === x).length}　
            </span>
          ))}
          <details>
            <summary>Website & collections</summary>
            <form action={save}>
              {Object.entries(s).map(([k, v]) => (
                <label key={k}>
                  {k === "categories"
                    ? "Collections in order, comma separated (reassign photos after renaming)"
                    : k}
                  {["audio", "likes", "favorites"].includes(k) ? (
                    <input type="checkbox" name={k} defaultChecked={!!v} />
                  ) : k === "motion" ? (
                    <select name={k} defaultValue={v}>
                      {["Minimal", "Balanced", "Cinematic", "Immersive"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                  ) : (
                    <textarea name={k} defaultValue={v} />
                  )}
                </label>
              ))}
              <button name="op" value="settings">
                Save settings
              </button>
            </form>
          </details>
          <form
            action={async (f) => {
              const files = f.getAll("images");
              const errors = [];
              for (const file of files) {
                if (!(file instanceof File)) continue;
                set("Importing " + file.name);
                const data = new FormData();
                data.set("op", "upload");
                data.set("file", file);
                const e = await act(data);
                if (e) errors.push(file.name + " " + e);
              }
              set(errors.join(", ") || "Imported as drafts");
            }}
          >
            <input
              required
              type="file"
              multiple
              name="images"
              accept="image/*"
            />
            <button>Import photographs</button>
          </form>
          <input
            placeholder="Search library"
            onChange={(e) => search(e.target.value.toLowerCase())}
          />
          {list
            .filter((p) => JSON.stringify(p).toLowerCase().includes(q))
            .map((p) => (
              <details key={p.id}>
                <summary>
                  {p.title} · {p.status} · {p.total} likes
                </summary>
                <img
                  loading="lazy"
                  width="260"
                  alt={p.alt}
                  src={
                    p.id.length === 1 ? "/" + p.id + ".jpg" : "/media/" + p.id
                  }
                />
                <form action={save}>
                  <input type="hidden" name="id" value={p.id} />
                  {(["title", "alt", "story", "details", "rank"] as const).map(
                    (k) => (
                      <label key={k}>
                        {k}
                        <textarea
                          required={["title", "alt"].includes(k)}
                          name={k}
                          defaultValue={p[k]}
                        />
                      </label>
                    ),
                  )}
                  <label>
                    Collection
                    <select name="category" defaultValue={p.category}>
                      {cats.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Status
                    <select name="status" defaultValue={p.status}>
                      {["Draft", "Published", "Private", "Archived"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Homepage
                    <input
                      name="featured"
                      type="checkbox"
                      defaultChecked={!!p.featured}
                    />
                  </label>
                  <button name="op" value="edit">
                    Save photograph
                  </button>
                </form>
              </details>
            ))}
        </>
      )}
    </main>
  );
}
