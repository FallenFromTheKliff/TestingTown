import { MAX_NUDGE, MAX_SIZE, MIN_SIZE, type Placement, type Town } from "../contract/bundle";
import { assetOf, footprintOf, joinTiles, lineOf, spotOf, type Catalog, type Line } from "./catalog";

interface TownIndex {
  catalog: Catalog;
  custom: Town["custom"];
  tiles: Map<string, Placement[]>;
  fences: { object: Placement; line: Line }[];
}

const tilesOf = (catalog: Catalog, placement: Placement, custom: Town["custom"]) => {
  const { x, y, layer } = placement;
  const { cols, rows } = footprintOf(catalog, placement, custom);
  return Array.from({ length: cols * rows }, (_, index) => `${layer}:${x + (index % cols)},${y + Math.floor(index / cols)}`);
};

const indexes = new WeakMap<Placement[], TownIndex>();

const indexOf = ({ objects, custom }: Town, catalog: Catalog) => {
  const known = indexes.get(objects);
  if (known?.catalog === catalog && known.custom === custom) return known;
  const index: TownIndex = { catalog, custom, tiles: new Map(), fences: [] };
  for (const object of objects) {
    for (const tile of tilesOf(catalog, object, custom)) index.tiles.set(tile, [...(index.tiles.get(tile) ?? []), object]);
    if (joinTiles(catalog, object.asset, custom)) index.fences.push({ object, line: lineOf(catalog, object, custom) });
  }
  indexes.set(objects, index);
  return index;
};

const edgeProblem = "That goes past the edge of the map";

const overlaps = (a: Line, b: Line) => {
  if (a.across !== b.across) return false;
  const [along, beside] = a.across ? (["x", "y"] as const) : (["y", "x"] as const);
  const shared = Math.min(a.ends[1][along], b.ends[1][along]) - Math.max(a.ends[0][along], b.ends[0][along]);
  return Math.abs(a.middle[beside] - b.middle[beside]) < 0.75 && shared > 0.25;
};

const othersOn = (town: Town, catalog: Catalog, placement: Placement) => {
  const { tiles } = indexOf(town, catalog);
  return [...new Set(tilesOf(catalog, placement, town.custom).flatMap((tile) => tiles.get(tile) ?? []))].filter(
    ({ id }) => id !== placement.id
  );
};

const isInside = (town: Town, catalog: Catalog, placement: Placement) => {
  const { x, y } = placement;
  const { cols, rows } = footprintOf(catalog, placement, town.custom);
  return x >= 0 && y >= 0 && x + cols <= town.cols && y + rows <= town.rows;
};

export const tileProblem = (town: Town, catalog: Catalog, placement: Placement) => {
  if (!isInside(town, catalog, placement)) return edgeProblem;
  const [other] = othersOn(town, catalog, placement);
  return other ? `${assetOf(catalog, other.asset, town.custom).name} is already there on Layer ${placement.layer}` : "";
};

const sameSpots = (town: Town, catalog: Catalog, piece: Placement): Placement[] => {
  const { x: left, y: top } = spotOf(catalog, piece, town.custom);
  const around = (value: number) => [-1, 0, 1, 2].map((step) => Math.floor(value) + step);
  return around(left)
    .flatMap((x) => around(top).map((y) => ({ x, y, away: Math.abs(left - x) + Math.abs(top - y) })))
    .toSorted((a, b) => a.away - b.away)
    .map(({ x, y }) => ({ ...piece, x, y, dx: Math.round((left - x - top + y) * 32), dy: Math.round((left - x + top - y) * 16) }))
    .filter((spot) => Math.max(Math.abs(spot.dx), Math.abs(spot.dy)) <= MAX_NUDGE && isInside(town, catalog, spot));
};

const swap = (town: Town, piece: Placement): Town => ({
  ...town,
  objects: town.objects.map((object) => (object.id === piece.id ? piece : object))
});

const fitFence = (town: Town, catalog: Catalog, piece: Placement): { piece: Placement; moved: Placement[] } | string => {
  const isFence = ({ asset }: Placement) => joinTiles(catalog, asset, town.custom) > 0;
  const line = lineOf(catalog, piece, town.custom);
  const twin = indexOf(town, catalog).fences.find(
    ({ object, line: other }) => object.id !== piece.id && object.layer === piece.layer && overlaps(line, other)
  );
  if (twin) return `${assetOf(catalog, twin.object.asset, town.custom).name} is already there on Layer ${piece.layer}`;

  const spots = sameSpots(town, catalog, piece);
  if (!spots.length) return edgeProblem;
  const free = spots.find((spot) => !tileProblem(town, catalog, spot));
  if (free) return { piece: free, moved: [] };

  for (const spot of spots) {
    const neighbors = othersOn(town, catalog, spot);
    if (!neighbors.every(isFence)) continue;
    const leaving = new Set([piece.id, ...neighbors.map(({ id }) => id)]);
    const claimed = new Set(tilesOf(catalog, spot, town.custom));
    const moved = neighbors.flatMap((neighbor) => {
      const place = sameSpots(town, catalog, neighbor).find(
        (other) =>
          tilesOf(catalog, other, town.custom).every((tile) => !claimed.has(tile)) &&
          othersOn(town, catalog, other).every(({ id }) => leaving.has(id))
      );
      if (place) tilesOf(catalog, place, town.custom).forEach((tile) => claimed.add(tile));
      return place ?? [];
    });
    if (moved.length === neighbors.length) return { piece: spot, moved };
  }
  return tileProblem(town, catalog, spots[0]);
};

export const blockedBy = (town: Town, catalog: Catalog, placement: Placement) => {
  if (!joinTiles(catalog, placement.asset, town.custom)) return tileProblem(town, catalog, placement);
  const fit = fitFence(town, catalog, placement);
  return typeof fit === "string" ? fit : "";
};

export const placeObject = (town: Town, catalog: Catalog, object: Placement): Town | string => {
  const objects = town.objects.some(({ id }) => id === object.id) ? town.objects : [...town.objects, object];
  if (!joinTiles(catalog, object.asset, town.custom)) return tileProblem(town, catalog, object) || swap({ ...town, objects }, object);
  const fit = fitFence(town, catalog, object);
  return typeof fit === "string" ? fit : [fit.piece, ...fit.moved].reduce(swap, { ...town, objects });
};

export const placeObjects = (town: Town, catalog: Catalog, objects: Placement[]) =>
  objects.reduce<Town | string>((next, object) => (typeof next === "string" ? next : placeObject(next, catalog, object)), town);

export const changeObject = (town: Town, catalog: Catalog, id: string, patch: Partial<Placement>): Town | string => {
  const current = town.objects.find((object) => object.id === id);
  return current ? placeObject(town, catalog, { ...current, ...patch }) : "That item is no longer on the map";
};

export const settleFences = (town: Town, catalog: Catalog): Town => {
  const isFence = ({ asset }: Placement) => joinTiles(catalog, asset, town.custom) > 0;
  const fences = town.objects.filter(isFence);
  if (fences.every((fence) => !tileProblem(town, catalog, fence))) return town;
  return fences.reduce<Town>(
    (next, fence) => {
      const placed = placeObject(next, catalog, fence);
      return typeof placed === "string" ? { ...next, objects: [...next.objects, fence] } : placed;
    },
    { ...town, objects: town.objects.filter((object) => !isFence(object)) }
  );
};

export const deleteObject = (town: Town, id: string): Town => ({
  ...town,
  objects: town.objects.filter((object) => object.id !== id)
});

export const deleteObjects = (town: Town, ids: string[]): Town => {
  const gone = new Set(ids);
  return { ...town, objects: town.objects.filter(({ id }) => !gone.has(id)) };
};

export const paintTile = (town: Town, tile: string, x: number, y: number): Town | string => {
  const size = tile === "intersection" ? 2 : 1;
  if (x < 0 || y < 0 || x + size > town.cols || y + size > town.rows) return edgeProblem;
  const cells =
    tile === "intersection"
      ? { [`${x},${y}`]: tile, [`${x + 1},${y}`]: "road", [`${x},${y + 1}`]: "road", [`${x + 1},${y + 1}`]: "road" }
      : { [`${x},${y}`]: tile };
  return { ...town, tiles: { ...town.tiles, ...cells } };
};

export const resizeTown = (town: Town, catalog: Catalog, cols: number, rows: number): Town | string => {
  if (Math.min(cols, rows) < MIN_SIZE || Math.max(cols, rows) > MAX_SIZE) return `A map can be ${MIN_SIZE} to ${MAX_SIZE} tiles wide`;
  const outside = town.objects
    .filter((object) => {
      const size = footprintOf(catalog, object, town.custom);
      return object.x + size.cols > cols || object.y + size.rows > rows;
    })
    .map(({ asset }) => assetOf(catalog, asset, town.custom).name);
  return outside.length ? `Move these away from the edge first: ${[...new Set(outside)].join(", ")}` : { ...town, cols, rows };
};