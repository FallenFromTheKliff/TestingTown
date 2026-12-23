import { useEffect, useRef, useState } from "react";

import { isLightweight, useSettings } from "../../settings/performance";

import type { Town } from "../../engine/contract/bundle";
import type { Camera } from "../../engine/input/camera";

const PAUSE = 50;
const HIDDEN_TAB = 5000;
const AFTER_EDIT = 500;
const FEWEST_FRAMES = 8;

interface SpeedDisplayProps {
  camera: Camera;
  town?: Town;
  className: string;
}

export default function SpeedDisplay({ camera, town, className }: SpeedDisplayProps) {
  const lightweight = isLightweight(useSettings());
  const [now, setNow] = useState("counting...");
  const [move, setMove] = useState("drag or zoom the map");
  const [pause, setPause] = useState("none yet");
  const seen = useRef(town);
  const editedAt = useRef(-Infinity);

  useEffect(() => {
    if (seen.current && seen.current !== town) editedAt.current = performance.now();
    seen.current = town;
  }, [town]);

  useEffect(() => {
    let previous = performance.now();
    let since = previous;
    let count = 0;
    let moved = false;
    let glided = false;
    let zoomed = false;
    let { zoom } = camera.get();
    let times: number[] = [];

    const step = (time: number) => {
      const took = time - previous;
      previous = time;
      count++;
      if (camera.isGliding()) glided = moved = true;
      if (moved && took < HIDDEN_TAB) times.push(took);
      moved = false;
      if (times.length && !camera.isMoving()) {
        const sorted = times.toSorted((a, b) => a - b);
        if (sorted.length >= FEWEST_FRAMES)
          setMove(
            `${Math.round(sorted[sorted.length >> 1])} ms, slowest ${Math.round(sorted.at(-1)!)} ms, ${zoomed ? "zoom" : glided ? "arrows" : "swipe"}`
          );
        times = [];
        zoomed = glided = false;
      }
      if (took > PAUSE && took < HIDDEN_TAB)
        setPause(
          `${Math.round(took)} ms, ${camera.isMoving() ? "moving the map" : time - editedAt.current < AFTER_EDIT ? "after an edit" : "at rest"}`
        );
      if (time - since > 1000) {
        setNow(`${Math.round((count * 1000) / (time - since))} per second`);
        since = time;
        count = 0;
      }
      request = requestAnimationFrame(step);
    };
    let request = requestAnimationFrame(step);
    const unsubscribe = camera.subscribe(() => {
      const next = camera.get().zoom;
      moved = true;
      zoomed ||= next !== zoom;
      zoom = next;
    });
    return () => {
      cancelAnimationFrame(request);
      unsubscribe();
    };
  }, [camera]);

  const rows = [
    ["Now", now],
    ["Last move", move],
    ["Last pause", pause],
    ["Town", `${town?.objects.length ?? 0} items, Lightweight ${lightweight ? "on" : "off"}`],
    ["Screen", `${window.innerWidth} × ${window.innerHeight} at ${window.devicePixelRatio}x`]
  ];

  return (
    <dl
      aria-label="Speed Display"
      className={`brutal pointer-events-none absolute z-26 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 rounded-xl bg-white px-4 py-3 text-sm text-diwa-dark-blue max-md:gap-x-3 max-md:px-3 max-md:py-2 max-md:text-xs ${className}`}
    >
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="font-helvetica font-bold">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}