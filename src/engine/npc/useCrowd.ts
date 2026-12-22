import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { gsap } from "gsap";

import type { NpcDef, Placement, Town } from "../contract/bundle.ts";
import type { Catalog } from "../grid/catalog.ts";
import { derivedOf, type Derived } from "../grid/derived.ts";
import type { Spot } from "../grid/walking.ts";
import { assetOf } from "../grid/catalog.ts";
import type { Camera } from "../input/camera.ts";
import { boxAt } from "../renderer/projection.ts";
import { createCrowd, type Crowd } from "./crowd.ts";

/** The device asks for less motion. This wins over every setting on the page. */
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
gsap.ticker.fps(30);
const nobody: Placement[] = [];

/**
 * Put a person's picture at a place, straight on the page instead of through
 * React. When they pass in front of or behind something, only their own element
 * moves in the drawing order; everything else stays as it was sorted.
 */
const drawer = (stage: RefObject<HTMLElement | null>, { objects, custom }: Town, catalog: Catalog) => {
  const placements = new Map(objects.map((object) => [object.id, object]));
  const nodes = new Map<string, Element>();
  return (id: string, spot: Spot, front: number) => {
    const object = placements.get(id)!;
    let node = nodes.get(id);
    if (!node?.isConnected) {
      node = stage.current?.querySelector(`[data-walker="${CSS.escape(id)}"]`) ?? undefined;
      if (!node) return;
      nodes.set(id, node);
    }
    const { left, bottom } = boxAt({ ...object, ...spot }, assetOf(catalog, object.asset, custom));
    node.setAttribute("transform", `translate(${left} ${bottom})`);
    // One tile in size and on layer 2: the same sum as depthOf in renderer/depth.ts.
    const depth = String(front + 1 + 0.2);
    // Moving an element takes the keyboard focus away from it, so wait until it is left.
    if (node.getAttribute("data-depth") === depth || node === document.activeElement) return;
    node.setAttribute("data-depth", depth);
    const next = [...node.parentElement!.children].find((other) => other !== node && Number(other.getAttribute("data-depth") ?? Infinity) > Number(depth)) ?? null;
    if (node.nextElementSibling !== next) node.parentElement!.insertBefore(node, next);
  };
};

interface CrowdOptions {
  town: Town | null;
  catalog: Catalog | null;
  stage: RefObject<HTMLDivElement | null>;
  /** Id of the person who should stand still. */
  held: string | null;
  /** Everyone also waits while this camera moves, because walking and moving at once is too much for old devices. */
  camera: Camera;
  /** False makes everyone stand still where they are, for Lightweight mode. */
  walking: boolean;
  /** Stops everything, for example while the editor is open. */
  paused: boolean;
  /** Where the visitor stands, for NEAR interactions. */
  visitorAt: Spot | null;
  onNear: (npc: NpcDef) => void;
}

/**
 * Runs the crowd for a page. One shared ticker moves everybody, and it stops
 * when the page is closed, the browser tab is hidden or "paused" is set.
 */
export default function useCrowd({ town, catalog, stage, camera, walking, held, paused, visitorAt, onNear }: CrowdOptions) {
  const crowd = useRef<Crowd | null>(null);
  const greet = useRef(onNear);
  const derived: Derived | null = town && catalog ? derivedOf(town, catalog) : null;
  const x = visitorAt?.x;
  const y = visitorAt?.y;

  useEffect(() => { greet.current = onNear; });

  useLayoutEffect(() => {
    crowd.current = town && catalog ? createCrowd({ town, catalog, draw: drawer(stage, town, catalog) }) : null;
  }, [town, catalog, stage]);

  useLayoutEffect(() => {
    const current = crowd.current;
    if (!current || paused) return;
    const move = (_time: number, milliseconds: number) => current.tick(milliseconds / 1000, walking && !calm && !camera.isMoving());
    const follow = () => {
      gsap.ticker.remove(move);
      if (!document.hidden) gsap.ticker.add(move);
    };
    current.drawAll();
    follow();
    document.addEventListener("visibilitychange", follow);
    return () => {
      document.removeEventListener("visibilitychange", follow);
      gsap.ticker.remove(move);
    };
  }, [town, catalog, paused, walking, camera]);

  useEffect(() => { crowd.current?.hold(held); }, [held, town, catalog]);

  useEffect(() => {
    crowd.current?.watchNear(x === undefined || y === undefined ? null : { x, y }, (npc) => greet.current(npc));
  }, [x, y, town, catalog]);

  return { walkers: derived?.walkers ?? nobody, spotOf: (id: string) => crowd.current?.spotOf(id) };
}