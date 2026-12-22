import { MAX_SIZE, MIN_SIZE, type Placement, type Town } from "../contract/bundle";
import { assetOf, footprintOf, type Catalog } from "./catalog";

interface TileIndex { catalog: Catalog; custom: Town["custom"]; cols: number; rows: number; tiles: Map<string, Placement[]> };

const indexes = new WeakMap<Placement[], TileIndex>();

const occupiedTiles = ({ objects, custom, cols, rows }: Town, catalog: Catalog) => {
  const known = indexes.get(objects);
  if (known?.catalog === catalog && known.custom === custom && known.cols === cols && known.rows === rows) return known.tiles;
  const tiles: TileIndex["tiles"] = new Map();
  for (const object of objects) {
    const size = footprintOf(catalog, object, custom);
    for (let y = Math.max(0, object.y); y < Math.min(rows, object.y + size.rows); y++) for (let x = Math.max(0, object.x); x < Math.min(cols, object.x + size.cols); x++) {
      const key = `${object.layer}:${x},${y}`;
      tiles.set(key, [...tiles.get(key) ?? [], object]);
    }
  }
  indexes.set(objects, { catalog, custom, cols, rows, tiles });
  return tiles;
};

export const blockedBy = (town: Town, catalog: Catalog, placement: Placement) => {
  const { id, x, y, layer } = placement;
  const { cols, rows } = footprintOf(catalog, placement, town.custom);
  if (x < 0 || y < 0 || x + cols > town.cols || y + rows > town.rows) return "That goes past the edge of the map";
  const taken = occupiedTiles(town, catalog);
  for (let row = y; row < y + rows; row++) for (let column = x; column < x + cols; column++) {
    const other = taken.get(`${layer}:${column},${row}`)?.find((object) => object.id !== id);
    if (other) return `${assetOf(catalog, other.asset, town.custom).name} is already there on Layer ${layer}`;
  }
  return "";
};

export const placeObject = (town: Town, catalog: Catalog, object: Placement): Town | string => blockedBy(town, catalog, object) || { ...town, objects: [...town.objects, object] };

export const placeObjects = (town: Town, catalog: Catalog, objects: Placement[]) => objects.reduce<Town | string>((next, object) => typeof next === "string" ? next : placeObject(next, catalog, object), town);

export const changeObject = (town: Town, catalog: Catalog, id: string, patch: Partial<Placement>): Town | string => {
  const current = town.objects.find((object) => object.id === id);
  if (!current) return "That item is no longer on the map";
  const next = { ...current, ...patch };
  return blockedBy(town, catalog, next) || { ...town, objects: town.objects.map((object) => object.id === id ? next : object) };
};

export const deleteObject = (town: Town, id: string): Town => ({ ...town, objects: town.objects.filter((object) => object.id !== id) });

export const paintTile = (town: Town, tile: string, x: number, y: number): Town | string => {
  const size = tile === "intersection" ? 2 : 1;
  if (x < 0 || y < 0 || x + size > town.cols || y + size > town.rows) return "That goes past the edge of the map";
  const cells = tile === "intersection" ? { [`${x},${y}`]: tile, [`${x + 1},${y}`]: "road", [`${x},${y + 1}`]: "road", [`${x + 1},${y + 1}`]: "road" } : { [`${x},${y}`]: tile };
  return { ...town, tiles: { ...town.tiles, ...cells } };
};

export const resizeTown = (town: Town, catalog: Catalog, cols: number, rows: number): Town | string => {
  if (Math.min(cols, rows) < MIN_SIZE || Math.max(cols, rows) > MAX_SIZE) return `A map can be ${MIN_SIZE} to ${MAX_SIZE} tiles wide`;
  const outside = town.objects.filter((object) => {
    const size = footprintOf(catalog, object, town.custom);
    return object.x + size.cols > cols || object.y + size.rows > rows;
  }).map(({ asset }) => assetOf(catalog, asset, town.custom).name);
  return outside.length ? `Move these away from the edge first: ${[...new Set(outside)].join(", ")}` : { ...town, cols, rows };
};