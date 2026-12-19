"use client";
import { useLinkStatus } from "next/link";
import { useEffect, useRef } from "react";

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
export function PendingPhoto() {
  const { pending } = useLinkStatus();
  return pending ? <ApertureLoader title="photograph" /> : null;
}
export function Frame({
  url,
  alt,
  ready,
  failed,
  detail,
  zoom,
  onZoom,
}: {
  url: string;
  alt: string;
  ready: () => void;
  failed: () => void;
  detail: boolean;
  zoom: boolean;
  onZoom: () => void;
}) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    let active = true;
    const image = ref.current!;
    image
      .decode()
      .then(() => {
        if (active) ready();
      })
      .catch(() => {
        if (active) failed();
      });
    return () => {
      active = false;
    };
  }, [url, ready, failed]);
  return (
    <img
      ref={ref}
      src={url}
      alt={alt}
      fetchPriority="high"
      className={detail ? (zoom ? "zoom" : "") : "scene"}
      onClick={detail ? onZoom : undefined}
    />
  );
}
