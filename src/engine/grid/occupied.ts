import type { Placement, Town } from "../contract/bundle.ts";
import { footprintOf, type Catalog } from "./catalog.ts";

interface Occupied { catalog: Catalog; custom: Town["custom"]; cols: number; rows: number; tiles: Map<string, Placement[]> }

const cache = new WeakMap<Placement[], Occupied>();

/**
 * Which things stand on which tile, written as "layer:x,y". It is made once for
 * each list of things and then only looked up, so asking whether a spot is free
 * costs the same on a small map as on a full one. Edits never change a list in
 * place, so a remembered answer cannot become wrong.
 *
 * Tiles outside the map are left out. A damaged backup could otherwise claim
 * millions of them.
 */
export const occupiedTiles = (town: Town, catalog: Catalog) => {
  const { objects, custom, cols, rows } = town;
  const known = cache.get(objects);
  if (known?.catalog === catalog && known.custom === custom && known.cols === cols && known.rows === rows) return known.tiles;
  const tiles: Occupied["tiles"] = new Map();
  for (const object of objects) {
    const size = footprintOf(catalog, object, custom);
    for (let y = Math.max(0, object.y); y < Math.min(rows, object.y + size.rows); y++) for (let x = Math.max(0, object.x); x < Math.min(cols, object.x + size.cols); x++) {
      const key = `${object.layer}:${x},${y}`;
      const there = tiles.get(key);
      if (there) there.push(object);
      else tiles.set(key, [object]);
    }
  }
  cache.set(objects, { catalog, custom, cols, rows, tiles });
  return tiles;
};