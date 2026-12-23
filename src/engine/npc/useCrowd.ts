import { useEffect, useRef, type RefObject } from "react";

import type { Town } from "../contract/bundle";
import type { Catalog } from "../grid/catalog";
import type { Camera } from "../input/camera";
import { createCrowd, type Crowd } from "./crowd";

const STEP = 50;

interface CrowdOptions {
  town?: Town;
  catalog: Catalog;
  camera: Camera;
  frame: RefObject<HTMLDivElement | null>;
  animated: boolean;
  walking: boolean;
  held: string | null;
}

export default function useCrowd({ town, catalog, camera, frame, animated, walking, held }: CrowdOptions) {
  const crowd = useRef<Crowd | null>(null);

  useEffect(() => {
    crowd.current = town && animated && frame.current ? createCrowd(town, catalog, frame.current) : null;
  }, [town, catalog, frame, animated]);

  useEffect(() => {
    crowd.current?.hold(held);
  }, [held, town, animated]);

  useEffect(() => {
    if (!walking) return;
    const timer = window.setInterval(() => {
      if (!camera.isMoving()) crowd.current?.tick(STEP / 1000);
    }, STEP);
    return () => window.clearInterval(timer);
  }, [walking, camera]);

  return { spotOf: (id: string) => crowd.current?.spotOf(id) };
}