import type { Placement, Town } from "../contract/bundle.ts";
import { footprintOf, type Catalog } from "./catalog.ts";
import { CROSSINGS, groundAt } from "./ground.ts";

export interface Spot { x: number; y: number }

const cellOf = (key: string) => key.split(",").map(Number) as [number, number];

/** The tile in front of a building's door, where the visitor's picture appears. */
export const doorOf = ({ x, y, flip }: Placement): Spot => flip ? { x: x + 1, y: y + 3 } : { x: x + 3, y: y + 1 };

const lanes = (size: number) => [0, size - 1, ...CROSSINGS.flatMap((line) => [line - 1, line + 2])];
const crosswalk = (along: number, across: number, size: number) => CROSSINGS.some((line) => along === line || along === line + 1) && lanes(size).includes(across);

/** Every tile a townsperson may step on: free sidewalk, and road only where sidewalks meet it. */
export const walkGrid = (town: Town, catalog: Catalog) => {
  const taken = new Set(town.objects.flatMap((object) => {
    const { cols, rows } = footprintOf(catalog, object, town.custom);
    return Array.from({ length: cols * rows }, (_, index) => `${object.x + index % cols},${object.y + Math.floor(index / cols)}`);
  }));
  const grid = new Set<string>();
  for (let y = 0; y < town.rows; y++) for (let x = 0; x < town.cols; x++) {
    const ground = groundAt(town, x, y);
    const open = ground === "sidewalk" || ground === "road" && (crosswalk(x, y, town.rows) || crosswalk(y, x, town.cols));
    if (open && !taken.has(`${x},${y}`)) grid.add(`${x},${y}`);
  }
  return grid;
};

/**
 * A walk of 4 to 18 tiles to a random place, or an empty list when there is none.
 * "avoid" lists the tiles other people are heading for, so two never stop on one tile.
 */
export const routeFrom = (grid: Set<string>, start: string, avoid: Set<string>, random = Math.random): Spot[] => {
  const back = new Map([[start, ""]]);
  const steps = new Map([[start, 0]]);
  const queue = [start];
  for (const key of queue) {
    const [x, y] = cellOf(key);
    for (const next of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) {
      if (!grid.has(next) || back.has(next)) continue;
      back.set(next, key);
      steps.set(next, steps.get(key)! + 1);
      queue.push(next);
    }
  }
  const ends = queue.filter((key) => steps.get(key)! >= 4 && steps.get(key)! <= 18 && !avoid.has(key));
  const route: Spot[] = [];
  for (let key = ends[Math.floor(random() * ends.length)] ?? ""; key && key !== start; key = back.get(key)!) {
    const [x, y] = cellOf(key);
    route.unshift({ x, y });
  }
  return route;
};

/**
 * Starting places for the people who wander, spread evenly over the sidewalks.
 * Someone the map already places stays there, and someone stationed who was
 * never placed is not shown.
 */
export const spawnWalkers = (town: Town, catalog: Catalog, grid: Set<string>): Placement[] => {
  const spots = [...grid].filter((key) => groundAt(town, ...cellOf(key)) === "sidewalk");
  const placed = new Set(town.objects.map(({ asset }) => asset));
  const codes = Object.values(catalog.npcs).filter(({ code, behavior }) => behavior === "WANDER" && !placed.has(code)).map(({ code }) => code);
  return codes.flatMap((code, index) => {
    const spot = spots[Math.floor((index + 0.5) * spots.length / codes.length)];
    if (!spot) return [];
    const [x, y] = cellOf(spot);
    return { id: code, asset: code, x, y, layer: 2 };
  });
};