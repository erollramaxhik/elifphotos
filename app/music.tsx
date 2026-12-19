"use client";
import { useEffect, useState } from "react";
import type { defaults } from "./db";
import { Music2 } from "lucide-react";
export default function Music({
  s,
  save,
  busy,
}: {
  s: typeof defaults;
  save: (f: FormData) => Promise<void>;
  busy: string;
}) {
  const [preview, set] = useState(""),
    [title, rename] = useState(s.trackTitle),
    [volume, adjust] = useState(s.volume);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  return (
    <form
      className="prefs musicPrefs"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        f.set("op", "music");
        void save(f);
      }}
    >
      <h2>Soundtrack</h2>
      <label className="drop">
        <Music2 />
        {preview
          ? "Choose a different file"
          : s.track
            ? "Replace track"
            : "Upload music"}
        <span>MP3, M4A, WAV or Ogg · up to 20 MB</span>
        <input
          name="song"
          type="file"
          accept=".mp3,.m4a,.wav,.ogg"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              set(URL.createObjectURL(f));
              rename(f.name.replace(/\.[^.]+$/, ""));
            }
          }}
        />
      </label>
      {preview || s.track ? (
        <>
          <audio
            controls
            preload="metadata"
            src={preview || "/soundtrack?v=" + s.track}
          />
          <label>
            Track title
            <input
              name="trackTitle"
              required
              value={title}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <label>
            Artist & credits
            <input name="credits" defaultValue={s.credits} />
          </label>
        </>
      ) : (
        <span>The built-in ambient tone plays until you upload a track.</span>
      )}
      {(
        [
          ["audio", "Enable music"],
          ["autoplay", "Play when the site opens"],
          ["loop", "Loop track"],
        ] as const
      ).map(([key, text]) => (
        <label className="toggle" key={key}>
          {text}
          <input type="checkbox" name={key} defaultChecked={!!s[key]} />
        </label>
      ))}
      <label>
        Starting volume · {volume}%
        <input
          type="range"
          min="1"
          max="100"
          name="volume"
          value={volume}
          onChange={(e) => adjust(e.target.value)}
        />
      </label>
      <span>
        Some browsers require a tap to start sound. A visitor’s previous mute
        choice takes priority. Only upload music you have permission to stream
        publicly.
      </span>
      <button disabled={!!busy} className="primary">
        {busy || "Save music"}
      </button>
    </form>
  );
}
