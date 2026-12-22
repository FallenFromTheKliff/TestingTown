import { MAX_SIZE, MIN_SIZE, type Placement, type Town } from "../contract/bundle.ts";
import { assetOf, footprintOf, type Catalog } from "./catalog.ts";
import { occupiedTiles } from "./occupied.ts";

/**
 * The rules for changing a town. Each edit returns the changed town, or a
 * sentence saying why it is not allowed. The town passed in is never modified,
 * so undo can keep the old one.
 *
 * TownService::check_layout in Laravel applies the same limits when a super
 * admin saves. Both are tested with the same example layouts.
 */

/**
 * Why a thing cannot stand where it is, or "" when it can. "own" is the id it has
 * on the map now, so it never blocks itself, also while its id is being changed.
 */
export const blockedBy = (town: Town, catalog: Catalog, placement: Placement, own = placement.id) => {
  const { x, y, layer } = placement;
  const { cols, rows } = footprintOf(catalog, placement, town.custom);
  if (x < 0 || y < 0 || x + cols > town.cols || y + rows > town.rows) return "That goes past the edge of the map";
  const taken = occupiedTiles(town, catalog);
  for (let row = y; row < y + rows; row++) for (let column = x; column < x + cols; column++) {
    const other = taken.get(`${layer}:${column},${row}`)?.find((object) => object.id !== own);
    if (other) return `${assetOf(catalog, other.asset, town.custom).name} is already there on Layer ${layer}`;
  }
  return "";
};

/** Put a new thing on the map, only where it fits. */
export const placeObject = (town: Town, catalog: Catalog, object: Placement): Town | string => {
  if (town.objects.some(({ id }) => id === object.id)) return `Something on the map already uses the id ${object.id}`;
  return blockedBy(town, catalog, object) || { ...town, objects: [...town.objects, object] };
};

/** Put several new things on the map as one edit. When one does not fit, none is placed. */
export const placeObjects = (town: Town, catalog: Catalog, objects: Placement[]): Town | string => {
  let next = town;
  for (const object of objects) {
    const placed = placeObject(next, catalog, object);
    if (typeof placed === "string") return placed;
    next = placed;
  }
  return next;
};

/** Change one placed thing: its tile, nudge, layer, picture, side or id. */
export const changeObject = (town: Town, catalog: Catalog, id: string, patch: Partial<Placement>): Town | string => {
  const current = town.objects.find((object) => object.id === id);
  if (!current) return "That item is no longer on the map";
  const next = { ...current, ...patch };
  if (town.objects.some((object) => object !== current && object.id === next.id)) return `Something on the map already uses the id ${next.id}`;
  return blockedBy(town, catalog, next, id) || { ...town, objects: town.objects.map((object) => object.id === id ? next : object) };
};

export const deleteObject = (town: Town, id: string): Town => ({ ...town, objects: town.objects.filter((object) => object.id !== id) });

/** Paint one tile. An intersection covers four tiles, so it also turns its neighbors into road. */
export const paintTile = (town: Town, tile: string, x: number, y: number): Town | string => {
  const size = tile === "intersection" ? 2 : 1;
  if (x < 0 || y < 0 || x + size > town.cols || y + size > town.rows) return "That goes past the edge of the map";
  const cells = tile === "intersection" ? { [`${x},${y}`]: tile, [`${x + 1},${y}`]: "road", [`${x},${y + 1}`]: "road", [`${x + 1},${y + 1}`]: "road" } : { [`${x},${y}`]: tile };
  return { ...town, tiles: { ...town.tiles, ...cells } };
};

/** Paint many tiles in one step, so one undo removes them all. */
export const paintTiles = (town: Town, tile: string, cells: [number, number][]): Town | string => {
  let next = town;
  for (const [x, y] of cells) {
    const painted = paintTile(next, tile, x, y);
    if (typeof painted === "string") return painted;
    next = painted;
  }
  return next;
};

/** Change the map size. Refused while a thing would end up outside. */
export const resizeTown = (town: Town, catalog: Catalog, cols: number, rows: number): Town | string => {
  if (Math.min(cols, rows) < MIN_SIZE || Math.max(cols, rows) > MAX_SIZE) return `A map can be ${MIN_SIZE} to ${MAX_SIZE} tiles wide`;
  const outside = town.objects.filter((object) => {
    const size = footprintOf(catalog, object, town.custom);
    return object.x + size.cols > cols || object.y + size.rows > rows;
  }).map(({ asset }) => assetOf(catalog, asset, town.custom).name);
  return outside.length ? `Move these away from the edge first: ${[...new Set(outside)].join(", ")}` : { ...town, cols, rows };
};