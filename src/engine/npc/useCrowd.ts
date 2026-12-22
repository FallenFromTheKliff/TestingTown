import { useEffect, useRef, useState, type RefObject } from "react";

import type { Town } from "../contract/bundle";
import type { Catalog } from "../grid/catalog";
import type { Camera } from "../input/camera";
import { createCrowd, type Crowd } from "./crowd";

const START_AFTER = 2000;
const FRAME = 50;
const CAMERA_PAUSE = 100;

interface CrowdOptions {
  town?: Town;
  catalog: Catalog;
  camera: Camera;
  frame: RefObject<HTMLDivElement | null>;
  animated: boolean;
  paused: boolean;
  held: string | null;
}

export default function useCrowd({ town, catalog, camera, frame, animated, paused, held }: CrowdOptions) {
  const crowd = useRef<Crowd | null>(null);
  const [ready, setReady] = useState(false);
  const loaded = Boolean(town);

  useEffect(() => {
    if (!loaded || !animated) return;
    const timer = window.setTimeout(() => setReady(true), START_AFTER);
    return () => {
      window.clearTimeout(timer);
      setReady(false);
    };
  }, [loaded, animated]);

  useEffect(() => {
    crowd.current = town && animated && frame.current ? createCrowd(town, catalog, frame.current) : null;
  }, [town, catalog, frame, animated]);

  useEffect(() => { crowd.current?.hold(held); }, [held, town, animated]);

  useEffect(() => {
    if (!ready || paused) return;
    let last = performance.now();
    let request = 0;
    const step = (now: number) => {
      request = requestAnimationFrame(step);
      if (now - last < FRAME - 2) return;
      crowd.current?.tick(Math.min(now - last, 100) / 1000);
      last = now;
    };
    const unsubscribe = camera.subscribe(() => { last = performance.now() + CAMERA_PAUSE; });
    request = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(request);
      unsubscribe();
    };
  }, [ready, paused, camera]);

  return { spotOf: (id: string) => crowd.current?.spotOf(id) };
}