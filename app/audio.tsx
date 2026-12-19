"use client";
import { useRef, useState } from "react";
export default function Audio() {
  const [on, set] = useState(false),
    ref = useRef<GainNode | null>(null);
  function toggle() {
    if (!ref.current) {
      const ctx = new AudioContext(),
        g = ctx.createGain();
      g.gain.value = 0;
      g.connect(ctx.destination);
      ref.current = g;
      for (const f of [110, 164.81, 220.3, 277.18, 329.5]) {
        const o = ctx.createOscillator();
        o.frequency.value = f;
        o.connect(g);
        o.start();
      }
    }
    const g = ref.current;
    g.gain.setTargetAtTime(
      on ? 0 : Number(localStorage.volume || 0.023),
      g.context.currentTime,
      0.35,
    );
    set(!on);
  }
  return (
    <div className="sound">
      <button onClick={toggle} aria-label="Ambient sound" aria-pressed={on}>
        <i>
          {[5, 13, 20, 9, 16, 7].map((h, i) => (
            <b key={i} style={{ height: h, animationDelay: i * 0.11 + "s" }} />
          ))}
        </i>
        Sound {on ? "on" : "off"}
      </button>
      {on && (
        <input
          aria-label="Volume"
          type="range"
          min="0"
          max=".06"
          step=".001"
          defaultValue={localStorage.volume || 0.023}
          onChange={(e) => {
            localStorage.volume = e.target.value;
            ref.current!.gain.value = +e.target.value;
          }}
        />
      )}
    </div>
  );
}
