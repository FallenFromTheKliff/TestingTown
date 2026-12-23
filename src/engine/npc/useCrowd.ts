import { useEffect, useRef, type RefObject } from "react";

import type { Town } from "../contract/bundle";
import type { Catalog } from "../grid/catalog";
import type { Camera } from "../input/camera";
import { createCrowd, type Crowd } from "./crowd";

const STEP = 50;
const START_AFTER = 2000;
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface CrowdOptions {
  town?: Town;
  catalog: Catalog;
  camera: Camera;
  frame: RefObject<HTMLDivElement | null>;
  walking: boolean;
  held: string | null;
}

export default function useCrowd({ town, catalog, camera, frame, walking, held }: CrowdOptions) {
  const crowd = useRef<Crowd | null>(null);
  const madeAt = useRef(0);

  useEffect(() => {
    crowd.current = town && frame.current ? createCrowd(town, catalog, frame.current) : null;
    madeAt.current = performance.now();
  }, [town, catalog, frame]);

  useEffect(() => {
    crowd.current?.hold(held);
  }, [held, town]);

  useEffect(() => {
    if (!walking || calm) return;
    const timer = window.setInterval(() => {
      if (document.hidden || camera.isMoving() || performance.now() - madeAt.current < START_AFTER) return;
      crowd.current?.tick(STEP / 1000);
    }, STEP);
    return () => window.clearInterval(timer);
  }, [walking, camera]);

  return { spotOf: (id: string) => crowd.current?.spotOf(id) };
}