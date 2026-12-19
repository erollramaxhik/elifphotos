"use client";
import { useEffect, useState } from "react";
import type { defaults } from "./db";
import { Music2, LoaderCircle } from "lucide-react";
async function extractAudio(file: File) {
  const {
    Input,
    MP4,
    BlobSource,
    Conversion,
    Output,
    Mp4OutputFormat,
    BufferTarget,
  } = await import("mediabunny");
  const input = new Input({ formats: [MP4], source: new BlobSource(file) });
  try {
    const audio = await input.getPrimaryAudioTrack();
    if (!audio || (await audio.getCodec()) !== "aac") return null;
    const target = new BufferTarget();
    const output = new Output({ target, format: new Mp4OutputFormat() });
    const conversion = await Conversion.init({
      input,
      output,
      tracks: "primary",
      video: { discard: true },
      tags: {},
      showWarnings: false,
    });
    if (!conversion.isValid) return null;
    await conversion.execute();
    if (!target.buffer) return null;
    return new File([target.buffer], file.name.replace(/\.mp4$/i, ".m4a"), {
      type: "audio/mp4",
    });
  } finally {
    input.dispose();
  }
}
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
    [song, select] = useState<File | null>(null),
    [preparing, prepare] = useState(false),
    [problem, warn] = useState(""),
    [title, rename] = useState(s.trackTitle),
    [volume, adjust] = useState(s.volume);
  async function pick(file: File) {
    set("");
    select(null);
    warn("");
    if (!/\.(mp3|m4a|mp4|wav|ogg)$/i.test(file.name))
      return warn("Choose MP3, M4A, MP4, WAV or Ogg.");
    if (!file.size || file.size > 20971520)
      return warn("Choose a nonempty file up to 20 MB.");
    prepare(true);
    try {
      const result = /\.mp4$/i.test(file.name)
        ? await extractAudio(file)
        : file;
      if (!result)
        return warn("This MP4 needs an AAC audio track. Choose another file.");
      select(result);
      set(URL.createObjectURL(result));
      rename(file.name.replace(/\.[^.]+$/, ""));
    } catch {
      warn(
        "Could not extract audio. Try an MP4 with AAC audio or an audio file.",
      );
    } finally {
      prepare(false);
    }
  }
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
        if (preparing || busy || problem) return;
        const f = new FormData(e.currentTarget);
        f.delete("song");
        if (song) f.set("song", song);
        f.set("op", "music");
        void save(f);
      }}
    >
      <h2>Soundtrack</h2>
      <label className="drop">
        {preparing ? <LoaderCircle className="studioSpinner" /> : <Music2 />}
        {preview
          ? "Choose a different file"
          : s.track
            ? "Replace track"
            : "Upload music"}
        <span>MP3, M4A, MP4 (AAC), WAV or Ogg · up to 20 MB</span>
        <input
          name="song"
          type="file"
          disabled={preparing || !!busy}
          accept=".mp3,.m4a,.mp4,.wav,.ogg"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void pick(f);
          }}
        />
      </label>
      {problem && (
        <div className="alert" role="alert">
          {problem}
          <button
            type="button"
            onClick={() => {
              warn("");
              rename(s.trackTitle);
            }}
          >
            Dismiss
          </button>
        </div>
      )}
      {preparing ? (
        <span role="status">Extracting audio on this device…</span>
      ) : song ? (
        <span role="status">
          Audio preview · {song.name} · Save music to upload
        </span>
      ) : null}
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
      <button disabled={!!busy || preparing || !!problem} className="primary">
        {(busy || preparing) && <LoaderCircle className="studioSpinner" />}
        {busy || "Save music"}
      </button>
    </form>
  );
}
