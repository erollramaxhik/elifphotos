"use client";
import { Heart } from "lucide-react";
import { useState, useRef } from "react";
import type { Photo } from "./db";
export function Like({ photo }: { photo: Photo }) {
  const [liked, show] = useState(Boolean(photo.liked)),
    [pending, wait] = useState(false),
    [error, warn] = useState("");
  const desired = useRef(liked),
    saved = useRef(liked),
    sending = useRef(false);
  async function toggle() {
    desired.current = !desired.current;
    show(desired.current);
    warn("");
    if (sending.current) return;
    sending.current = true;
    wait(true);
    try {
      while (desired.current !== saved.current) {
        const next = desired.current;
        const response = await fetch("/api/like", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: photo.id, liked: next }),
          keepalive: true,
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) throw Error(String(response.status));
        saved.current = next;
      }
    } catch (e) {
      desired.current = saved.current;
      show(saved.current);
      warn(
        e instanceof Error && e.message === "429"
          ? "Please wait one minute."
          : "Couldn’t save. Try again.",
      );
    } finally {
      sending.current = false;
      wait(false);
    }
  }
  const count = Math.max(
    0,
    photo.total + Number(liked) - Number(Boolean(photo.liked)),
  );
  return (
    <div className="reaction">
      <button
        aria-label={"Like, " + count + (count === 1 ? " like" : " likes")}
        aria-pressed={liked}
        aria-busy={pending}
        onClick={toggle}
      >
        <span key={String(liked)} className="beat">
          <Heart />
        </span>
        <span aria-live="polite">{count}</span>
      </button>
      {error && (
        <span className="likeError" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
