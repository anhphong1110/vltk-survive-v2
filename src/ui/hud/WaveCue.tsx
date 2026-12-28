import { useEffect, useState } from "preact/hooks";
import type { WaveCueVm } from "../../view-models/hud/hudVm.ts";
import "./waveHud.css";

const CUE_MS = 1400;

function arrowPosition(screenAngle: number) {
  const dx = Math.cos(screenAngle);
  const dy = -Math.sin(screenAngle);
  const reach = 50 / Math.max(Math.abs(dx), Math.abs(dy));
  return {
    left: `${50 + dx * reach}%`,
    top: `${50 + dy * reach}%`,
    rotate: `${-screenAngle}rad`,
  };
}

export function WaveCue({
  serial,
  label,
  tone,
  screenAngle,
}: Readonly<Omit<WaveCueVm, "sim">>) {
  const [expired, setExpired] = useState(0);
  useEffect(() => {
    const handle = window.setTimeout(() => setExpired(serial), CUE_MS);
    return () => window.clearTimeout(handle);
  }, [serial]);
  if (label === "" || expired === serial) return null;
  return (
    <div key={serial} class={`wave-cue ${tone}`}>
      <div class="wave-banner" role="status">
        {label}
      </div>
      {tone !== "boss" && (
        <div class="wave-arrow-zone" aria-hidden="true">
          <svg
            class="wave-arrow"
            viewBox="0 0 18 18"
            style={arrowPosition(screenAngle)}
          >
            <path d="M3 2 16 9 3 16 6 9Z" />
          </svg>
        </div>
      )}
    </div>
  );
}
