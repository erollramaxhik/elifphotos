"use client";
import { useRef, useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CloudUpload,
  LoaderCircle,
  Plus,
  X,
  AlertCircle,
} from "lucide-react";
import { act } from "./actions";

type Row = {
  file: File;
  key: number;
  stage: "Queued" | "Uploading" | "Processing" | "Draft saved" | "Failed";
  percent: number;
  error?: string;
};
function send(
  row: Row,
  category: string,
  update: (values: Partial<Row>) => void,
) {
  return new Promise<string>((resolve) => {
    const req = new XMLHttpRequest();
    const data = new FormData();
    data.append("file", row.file);
    data.append("category", category);
    req.open("POST", "/api/studio/upload");
    req.responseType = "json";
    req.timeout = 180000;
    req.upload.onprogress = (e) => {
      if (e.lengthComputable)
        update({ percent: Math.floor((e.loaded / e.total) * 100) });
    };
    req.upload.onload = () => update({ stage: "Processing", percent: 100 });
    req.onload = () =>
      resolve(
        req.status === 201 && req.response?.ok
          ? ""
          : req.response?.message ||
              (req.status === 413
                ? "File too large"
                : "Could not save this file. Retry."),
      );
    req.onerror = () =>
      resolve("Connection lost. Check your network and retry.");
    req.ontimeout = () => resolve("Timed out. Check Drafts before retrying.");
    req.send(data);
  });
}
function Thumb({ file }: { file: File }) {
  const [url, set] = useState("");
  useEffect(() => {
    const address = URL.createObjectURL(file);
    set(address);
    return () => URL.revokeObjectURL(address);
  }, [file]);
  return url ? <img loading="lazy" alt="" src={url} /> : null;
}
export default function UploadPanel({
  cats,
  initial,
  busy,
  wait,
  finish,
}: {
  cats: string[];
  initial: string;
  busy: string;
  wait: (text: string) => void;
  finish: (count: number, category: string) => void;
}) {
  const [rows, set] = useState<Row[]>([]),
    [category, select] = useState(initial),
    [add, create] = useState(false),
    [issue, warn] = useState(""),
    [stopping, stop] = useState(false);
  const serial = useRef(0),
    cancel = useRef(false),
    router = useRouter(),
    [refreshing, startRefresh] = useTransition();
  const completed = rows.filter((r) => r.stage === "Draft saved").length;
  const pending = rows.filter((r) => r.stage !== "Draft saved");
  const active = rows.find(
    (r) => r.stage === "Uploading" || r.stage === "Processing",
  );
  function append(files: FileList | null) {
    if (!files || busy) return;
    const next = Array.from(files, (file) => ({
      file,
      key: ++serial.current,
      stage: "Queued" as const,
      percent: 0,
    }));
    set((old) => [...old, ...next]);
    warn("");
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    warn("");
    if (add) {
      const f = new FormData(e.currentTarget);
      f.set("op", "collection");
      wait("Creating collection…");
      try {
        const message = await act(f);
        if (message) {
          warn(message);
          return;
        }
        select(String(f.get("collection")).trim());
        create(false);
      } catch {
        warn("Could not create collection. Try again.");
      } finally {
        wait("");
      }
      return;
    }
    if (!pending.length) {
      finish(completed, category);
      return;
    }
    cancel.current = false;
    stop(false);
    let saved = completed;
    wait("Preparing files…");
    try {
      for (const [i, row] of pending.entries()) {
        if (cancel.current) break;
        function update(values: Partial<Row>) {
          set((old) =>
            old.map((item) =>
              item.key === row.key ? { ...item, ...values } : item,
            ),
          );
        }
        wait("Importing " + (i + 1) + " of " + pending.length);
        update({ stage: "Uploading", percent: 0, error: "" });
        const error =
          row.file.size > 20971520
            ? "Over 20 MB"
            : !row.file.size
              ? "Empty file"
              : await send(row, category, update);
        if (error) {
          update({ stage: "Failed", error });
          if (error.includes("Session expired")) break;
        } else {
          saved++;
          update({ stage: "Draft saved", percent: 100 });
        }
      }
      if (saved > completed && saved < rows.length)
        startRefresh(() => router.refresh());
      if (saved === rows.length) finish(saved, category);
      else
        warn(
          (saved ? saved + " saved as drafts. " : "") +
            (cancel.current
              ? "Paused. Resume when ready."
              : "Review the files below. Only unsaved files will retry."),
        );
    } catch {
      warn("Upload interrupted. Please retry the remaining files.");
    } finally {
      wait("");
      stop(false);
    }
  }
  return (
    <form className="uploadPanel" onSubmit={submit}>
      {add ? (
        <>
          <label>
            Collection name
            <input
              name="collection"
              autoFocus
              maxLength={80}
              required
              disabled={!!busy}
            />
          </label>
          <div className="uploadActions">
            <button
              type="button"
              disabled={!!busy}
              onClick={() => {
                create(false);
                warn("");
              }}
            >
              Cancel
            </button>
            <button className="primary" disabled={!!busy}>
              {busy ? <LoaderCircle className="studioSpinner" /> : <Plus />}
              {busy || "Create collection"}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="destination">
            <label>
              Save drafts to
              <select
                disabled={!!busy || !!completed}
                value={category}
                onChange={(e) => select(e.target.value)}
              >
                {cats.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            {!completed && (
              <button
                type="button"
                disabled={!!busy}
                onClick={() => {
                  create(true);
                  warn("");
                }}
              >
                <Plus />
                New collection
              </button>
            )}
          </div>
          {!busy && (
            <label
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                append(e.dataTransfer.files);
              }}
            >
              <CloudUpload />
              {rows.length ? "Add more photos" : "Drop photos here or browse"}
              <input
                name="images"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                onChange={(e) => {
                  append(e.target.files);
                  e.target.value = "";
                }}
              />
              <span>JPEG, PNG, WebP or AVIF · 20 MB each</span>
            </label>
          )}
          {!rows.length && (
            <span>Photos stay private as drafts until you publish them.</span>
          )}
          {!!rows.length && (
            <>
              <div className="uploadSummary" role="status">
                <strong>
                  {completed} of {rows.length} saved
                </strong>
                {active ? (
                  <span>
                    {active.stage === "Processing"
                      ? "Processing & saving"
                      : active.percent + "% uploaded"}{" "}
                    · {active.file.name}
                  </span>
                ) : (
                  <span>{pending.length} remaining</span>
                )}
                <progress
                  max={rows.length}
                  value={completed + (active ? active.percent / 100 : 0)}
                  aria-label="File transfer progress"
                />
              </div>
              <div className="queue">
                {rows.map((row) => (
                  <div className="queueItem" key={row.key}>
                    <Thumb file={row.file} />
                    <div>
                      <strong>{row.file.name}</strong>
                      <span>
                        {row.file.size < 1048576
                          ? Math.ceil(row.file.size / 1024) + " KB"
                          : (row.file.size / 1048576).toFixed(1) + " MB"}{" "}
                        · {row.error || row.stage}
                        {row.stage === "Uploading"
                          ? " " + row.percent + "%"
                          : ""}
                      </span>
                    </div>
                    {row.stage === "Draft saved" ? (
                      <Check />
                    ) : busy ? (
                      row === active ? (
                        <LoaderCircle className="studioSpinner" />
                      ) : null
                    ) : (
                      <button
                        type="button"
                        aria-label={"Remove " + row.file.name}
                        onClick={() => {
                          set((old) => old.filter((x) => x.key !== row.key));
                          warn("");
                        }}
                      >
                        <X />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
      {issue && (
        <div className="alert" role="alert">
          <AlertCircle />
          {issue}
        </div>
      )}
      {!add && !!rows.length && (
        <div className="uploadActions">
          {busy && pending.length > 1 && (
            <button
              type="button"
              disabled={stopping}
              onClick={() => {
                cancel.current = true;
                stop(true);
              }}
            >
              {stopping ? "Stopping…" : "Stop after this file"}
            </button>
          )}
          <button className="primary" disabled={!!busy || refreshing}>
            {busy || refreshing ? (
              <LoaderCircle className="studioSpinner" />
            ) : (
              <CloudUpload />
            )}
            {busy ||
              (refreshing
                ? "Updating library…"
                : !pending.length
                  ? "View drafts"
                  : issue
                    ? "Retry remaining"
                    : "Import photographs")}
          </button>
        </div>
      )}
    </form>
  );
}
