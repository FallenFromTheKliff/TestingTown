import type { Placement, Town } from "../contract/bundle";
import { assetOf, footprintOf, type Catalog } from "./catalog";
import { CROSSINGS, groundAt } from "./ground";

export interface Spot {
  x: number;
  y: number;
}

const spotOf = (key: string) => {
  const [x, y] = key.split(",").map(Number);
  return { x, y };
};
const lanes = (size: number) => [0, size - 1, ...CROSSINGS.flatMap((line) => [line - 1, line + 2])];
const crosswalk = (along: number, across: number, size: number) =>
  CROSSINGS.some((line) => along === line || along === line + 1) && lanes(size).includes(across);

export const doorOf = ({ x, y, flip }: Placement): Spot => (flip ? { x: x + 1, y: y + 3 } : { x: x + 3, y: y + 1 });

export const isWalker = (catalog: Catalog, { asset }: Placement, custom?: Town["custom"]) => {
  const { category, cols, rows } = assetOf(catalog, asset, custom);
  return category === "characters" && cols * rows === 1;
};

export const walkGrid = (town: Town, catalog: Catalog) => {
  const taken = new Set(
    town.objects
      .filter((object) => !isWalker(catalog, object, town.custom))
      .flatMap((object) => {
        const { cols, rows } = footprintOf(catalog, object, town.custom);
        return Array.from(
          { length: cols * rows },
          (_, index) => `${object.x + (index % cols)},${object.y + Math.floor(index / cols)}`
        );
      })
  );
  const walkable = new Set<string>();
  for (let y = 0; y < town.rows; y++) {
    for (let x = 0; x < town.cols; x++) {
      const ground = groundAt(town, x, y);
      const open =
        ground === "sidewalk" ||
        ground === "walkway" ||
        (ground === "road" && (crosswalk(x, y, town.rows) || crosswalk(y, x, town.cols)));
      if (open && !taken.has(`${x},${y}`)) walkable.add(`${x},${y}`);
    }
  }
  return walkable;
};

export const routeFrom = (walkable: Set<string>, start: string, avoid: Set<string>): Spot[] => {
  const back = new Map([[start, ""]]);
  const steps = new Map([[start, 0]]);
  for (const key of back.keys()) {
    const { x, y } = spotOf(key);
    if (steps.get(key)! < 14) {
      for (const next of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) {
        if (!walkable.has(next) || back.has(next)) continue;
        back.set(next, key);
        steps.set(next, steps.get(key)! + 1);
      }
    }
  }
  const ends = [...steps].filter(([key, count]) => count >= 4 && !avoid.has(key));
  const route: Spot[] = [];
  for (let key = ends[Math.floor(Math.random() * ends.length)]?.[0] ?? start; key !== start; key = back.get(key)!)
    route.unshift(spotOf(key));
  return route;
};

export const spawnVillagers = (town: Town, catalog: Catalog): Placement[] => {
  const spots = [...walkGrid(town, catalog)].map(spotOf).filter(({ x, y }) => groundAt(town, x, y) === "sidewalk");
  return Object.keys(catalog.villagers).flatMap((code, index, all) => {
    const spot = spots[Math.floor(((index + 0.5) * spots.length) / all.length)];
    return spot ? [{ id: code, asset: code, ...spot, layer: 2 }] : [];
  });
};