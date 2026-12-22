import { MAX_SIZE, MIN_SIZE, type Placement, type Town } from "../contract/bundle.ts";
import { assetOf, footprintOf, type Catalog } from "./catalog.ts";

/**
 * The rules for changing a town. Each edit returns the changed town, or a
 * sentence saying why it is not allowed. The town passed in is never modified,
 * so undo can keep the old one.
 *
 * TownService::check_layout in Laravel applies the same limits when a super
 * admin saves. Both are tested with the same example layouts.
 */

/** Why a thing cannot stand where it is, or "" when it can. */
export const blockedBy = (town: Town, catalog: Catalog, placement: Placement) => {
  const { id, x, y, layer } = placement;
  const { cols, rows } = footprintOf(catalog, placement, town.custom);
  if (x < 0 || y < 0 || x + cols > town.cols || y + rows > town.rows) return "That goes past the edge of the map";
  const other = town.objects.find((object) => {
    if (object.id === id || object.layer !== layer) return false;
    const size = footprintOf(catalog, object, town.custom);
    return x < object.x + size.cols && object.x < x + cols && y < object.y + size.rows && object.y < y + rows;
  });
  return other ? `${assetOf(catalog, other.asset, town.custom).name} is already there on Layer ${layer}` : "";
};

/** Put a new thing on the map, only where it fits. */
export const placeObject = (town: Town, catalog: Catalog, object: Placement): Town | string => {
  if (town.objects.some(({ id }) => id === object.id)) return `Something on the map already uses the id ${object.id}`;
  return blockedBy(town, catalog, object) || { ...town, objects: [...town.objects, object] };
};

/** Change one placed thing: its tile, nudge, layer, picture, side or id. */
export const changeObject = (town: Town, catalog: Catalog, id: string, patch: Partial<Placement>): Town | string => {
  const current = town.objects.find((object) => object.id === id);
  if (!current) return "That item is no longer on the map";
  const next = { ...current, ...patch };
  const rest = { ...town, objects: town.objects.filter((object) => object.id !== id) };
  if (rest.objects.some((object) => object.id === next.id)) return `Something on the map already uses the id ${next.id}`;
  return blockedBy(rest, catalog, next) || { ...town, objects: town.objects.map((object) => object.id === id ? next : object) };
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