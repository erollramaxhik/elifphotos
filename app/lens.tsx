"use client";
import { useLinkStatus } from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export function ApertureLoader({ title }: { title: string }) {
  return (
    <div className="focusing" role="status">
      <svg viewBox="-60 -60 120 120" aria-hidden="true">
        <circle
          r="53"
          stroke="currentColor"
          strokeDasharray="1 4.55"
          fill="none"
          strokeWidth="3"
        />
        <circle
          className="ring"
          r="47"
          stroke="currentColor"
          strokeDasharray="56 18"
          fill="none"
        />
        <g className="iris">
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={"rotate(" + i * 45 + ")"}>
              <path
                d="M-13 -37 Q4 -43 17 -35 L-6 -14 L-28 -14 Z"
                fill="currentColor"
              />
            </g>
          ))}
        </g>
      </svg>
      <span>Loading {title}</span>
    </div>
  );
}
export function PendingPhoto({ title = "photograph" }: { title?: string }) {
  const { pending } = useLinkStatus();
  return pending
    ? createPortal(
        <div className="routeLens">
          <ApertureLoader title={title} />
        </div>,
        document.body,
      )
    : null;
}

// Reserve the exact display ratio of the bundled WebP previews before network I/O.
const heights = [466, 466, 466, 876, 466, 465, 466, 417, 1050, 466];
export function Preview({
  id,
  url,
  alt,
  priority = false,
}: {
  id: string;
  url: string;
  alt: string;
  priority?: boolean;
}) {
  const [state, set] = useState<"waiting" | "ready" | "failed">("waiting");
  const height = heights[Number(id)];
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const image = ref.current!;
    let active = true;
    async function reveal() {
      try {
        await image.decode();
      } catch {
        if (!image.naturalWidth) {
          if (active) set("failed");
          return;
        }
      }
      if (active) set("ready");
    }
    function failed() {
      set("failed");
    }
    if (image.complete) void reveal();
    else {
      image.addEventListener("load", reveal);
      image.addEventListener("error", failed);
    }
    return () => {
      active = false;
      image.removeEventListener("load", reveal);
      image.removeEventListener("error", failed);
    };
  }, [url]);
  return (
    <div
      className={"previewFrame " + state}
      style={{ aspectRatio: height ? "700 / " + height : "3 / 2" }}
      aria-busy={state === "waiting"}
    >
      <img
        alt={alt}
        src={url}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        ref={ref}
      />
      {state === "waiting" && (
        <div aria-hidden="true">
          <ApertureLoader title="photo" />
        </div>
      )}
      {state === "failed" && <span>Preview unavailable</span>}
    </div>
  );
}
export function Frame({
  src: url,
  passive,
  prior,
  srcSet,
  sizes,
  alt,
  ready,
  failed,
  detail,
  zoom,
  onZoom,
}: {
  src: string;
  passive: boolean;
  prior: boolean;
  srcSet?: string;
  sizes?: string;
  alt: string;
  ready: (image: HTMLImageElement) => void;
  failed: () => void;
  detail: boolean;
  zoom: boolean;
  onZoom?: () => void;
}) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (passive) return;
    let active = true;
    const image = ref.current!;
    image
      .decode()
      .then(() => {
        if (active) ready(image);
      })
      .catch(() => {
        if (active) failed();
      });
    return () => {
      active = false;
    };
  }, [url, ready, failed, passive]);
  return (
    <img
      ref={ref}
      srcSet={srcSet}
      sizes={sizes}
      src={url}
      alt={alt}
      fetchPriority="high"
      className={
        detail ? (zoom ? "zoom" : "") : prior ? "scene prior" : "scene"
      }
      onClick={detail ? onZoom : undefined}
    />
  );
}
