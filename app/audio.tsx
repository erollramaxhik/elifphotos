"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { usePathname } from "next/navigation";
import type { defaults } from "./db";
export default function Audio({ s }: { s: typeof defaults }) {
  const admin = usePathname().startsWith("/admin");
  const [on, set] = useState(false),
    [blocked, prompt] = useState(false),
    [volume, adjust] = useState(Number(s.volume)),
    [failed, fail] = useState(false);
  const player = useRef<HTMLAudioElement>(null),
    gain = useRef<GainNode | null>(null);
  const start = useCallback(
    async (level: number, automatic: boolean) => {
      try {
        fail(false);
        if (s.track) {
          const a = player.current;
          if (!a) return;
          a.volume = level / 100;
          await a.play();
        } else {
          if (!gain.current) {
            const ctx = new AudioContext(),
              g = ctx.createGain();
            g.gain.value = 0;
            g.connect(ctx.destination);
            gain.current = g;
            for (const f of [110, 164.81, 220.3, 277.18, 329.5]) {
              const o = ctx.createOscillator();
              o.frequency.value = f;
              o.connect(g);
              o.start();
            }
          }
          const g = gain.current;
          if (automatic && g.context.state !== "running") {
            prompt(true);
            return;
          }
          await (g.context as AudioContext).resume();
          g.gain.setTargetAtTime(level * 0.0006, g.context.currentTime, 0.35);
        }
        set(true);
        prompt(false);
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        set(false);
        prompt(true);
        if (!automatic) fail(true);
      }
    },
    [s.track],
  );
  useEffect(() => {
    if (admin) return;
    const level = Number(localStorage.musicVolume || s.volume);
    adjust(level);
    if (s.autoplay && localStorage.musicMuted !== "yes") {
      if (player.current) player.current.preload = "auto";
      void start(level, true);
    }
    return () => {
      if (gain.current) {
        void (gain.current.context as AudioContext).close();
        gain.current = null;
      }
      set(false);
    };
  }, [admin, s.autoplay, s.volume, start]);
  useEffect(() => {
    if (
      admin ||
      !blocked ||
      on ||
      !s.autoplay ||
      failed ||
      localStorage.musicMuted === "yes"
    )
      return;
    function resume(event: Event) {
      if (!event.isTrusted || localStorage.musicMuted === "yes") return;
      if (
        event.target instanceof Element &&
        event.target.closest(".sound,input,textarea,select")
      )
        return;
      if (
        event instanceof KeyboardEvent &&
        (event.repeat ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          !["Enter", " ", "ArrowLeft", "ArrowRight"].includes(event.key))
      )
        return;
      void start(volume, false);
    }
    document.addEventListener("click", resume, true);
    document.addEventListener("keydown", resume, true);
    document.addEventListener("touchend", resume, {
      capture: true,
      passive: true,
    });
    return () => {
      document.removeEventListener("click", resume, true);
      document.removeEventListener("keydown", resume, true);
      document.removeEventListener("touchend", resume, true);
    };
  }, [admin, blocked, on, s.autoplay, failed, volume, start]);
  if (admin) return null;
  function toggle() {
    localStorage.musicMuted = on ? "yes" : "no";
    if (on) {
      prompt(false);
      player.current?.pause();
      const g = gain.current;
      if (g) g.gain.setTargetAtTime(0, g.context.currentTime, 0.12);
      set(false);
    } else void start(volume, false);
  }
  return (
    <div className="sound">
      {s.track && (
        <audio
          ref={player}
          preload={s.autoplay ? "auto" : "none"}
          src={"/soundtrack?v=" + s.track}
          loop={!!s.loop}
          onPause={() => set(false)}
          onPlaying={() => {
            set(true);
            prompt(false);
          }}
          onEnded={() => set(false)}
        />
      )}
      <button
        title={[s.trackTitle, s.credits].filter(Boolean).join(" · ")}
        onClick={toggle}
        aria-label={
          on
            ? "Sound on, Pause music"
            : blocked
              ? "Sound ready, Play music"
              : "Sound off, Play music"
        }
        aria-pressed={on}
      >
        <i>
          {[5, 13, 20, 9, 16, 7].map((h, i) => (
            <b key={i} style={{ height: h, animationDelay: i * 0.11 + "s" }} />
          ))}
        </i>
        {on ? "Sound on" : blocked ? "Sound ready" : "Sound off"}
      </button>
      {blocked && !on && !failed && s.autoplay && (
        <div className="musicHint">
          <span>Music starts on first interaction</span>
          <button
            onClick={() => {
              localStorage.musicMuted = "yes";
              prompt(false);
            }}
          >
            Stay muted
          </button>
        </div>
      )}
      {failed && <span role="alert">Audio unavailable</span>}
      {on && (
        <input
          aria-label="Volume"
          type="range"
          min="1"
          max="100"
          value={volume}
          onChange={(e) => {
            const n = Number(e.target.value);
            adjust(n);
            localStorage.musicVolume = String(n);
            if (player.current) player.current.volume = n / 100;
            if (gain.current) gain.current.gain.value = n * 0.0006;
          }}
        />
      )}
    </div>
  );
}
