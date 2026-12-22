import type { Placement, Town } from "../contract/bundle.ts";
import { assetOf, footprintOf, type Catalog } from "./catalog.ts";
import { blockedBy } from "./edits.ts";

/**
 * How fences, walls and hedges join end to end.
 *
 * A picture joins when its "joins" setting is on and it covers one row of 1 to 4
 * tiles. Pieces join only with the same picture on the same layer. Where they
 * join is worked out while placing and is never saved: the map keeps ordinary
 * things, so old maps and Laravel's check of a layout need no change.
 *
 * Positions here are in tiles and may be halves, because a fence stands in the
 * middle of its tiles. A corner is therefore half a tile off, which the nudge
 * that every placed thing already has (dx and dy) makes up for.
 */

/** The longest piece, in tiles. Laravel's StoreAssetRequest has the same limit. */
export const MAX_JOIN_TILES = 4;

/** How close to a joining place a tap must be, in tiles. Farther away, the piece goes on the tapped tile. */
export const JOIN_REACH = 1.25;

/** How much closer going straight on counts as, so a tap right on a plus sign does not turn a corner. */
const STRAIGHT_FIRST = 0.25;

export interface Point { x: number; y: number }

/** A thing that has no id yet. */
export type Piece = Omit<Placement, "id">;

/** The pieces that join: this picture, on this layer. "except" leaves out the piece being dragged. */
export interface Kind { asset: string; layer: number; except?: string }

/** One place where a next piece fits: the end it joins, where to tap for it, and its middle. */
export interface JoinSpot { end: Point; aim: Point; middle: Point; straight: boolean; piece: Piece }

const STEPS: Point[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];

const same = (a: Point, b: Point) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
const along = ({ x, y }: Point, step: Point, tiles: number): Point => ({ x: x + step.x * tiles, y: y + step.y * tiles });

/** How many tiles one piece covers, or 0 when this picture does not join. */
export const joinTiles = (catalog: Catalog, asset: string, custom?: Town["custom"]) => {
  const { joins, layer, cols, rows } = assetOf(catalog, asset, custom);
  return joins && layer > 1 && Math.min(cols, rows) === 1 && Math.max(cols, rows) <= MAX_JOIN_TILES ? Math.max(cols, rows) : 0;
};

/** The two ends and the middle of a placed piece, with its nudge counted in. */
const lineOf = (town: Town, catalog: Catalog, piece: Piece) => {
  const { cols, rows } = footprintOf(catalog, piece, town.custom);
  const across = assetOf(catalog, piece.asset, town.custom).cols > 1 !== Boolean(piece.flip);
  const { dx = 0, dy = 0 } = piece;
  // A nudge is in map pixels; a tile is 64 of them wide and 32 high.
  const middle = { x: piece.x + cols / 2 + dy / 32 + dx / 64, y: piece.y + rows / 2 + dy / 32 - dx / 64 };
  const half = Math.max(cols, rows) / 2;
  const step = across ? STEPS[1] : STEPS[2];
  return { middle, ends: [along(middle, step, -half), along(middle, step, half)], across };
};

/** The middle of a placed thing, which is where a dragged piece is compared with the places to join. */
export const middleOf = (town: Town, catalog: Catalog, piece: Piece) => lineOf(town, catalog, piece).middle;

const piecesOf = (town: Town, { asset, layer, except }: Kind) => town.objects.filter((object) => object.asset === asset && object.layer === layer && object.id !== except);

/** The ends nothing is joined to yet. The editor draws a plus sign on each. */
export const openEnds = (town: Town, catalog: Catalog, kind: Kind) => {
  if (!joinTiles(catalog, kind.asset, town.custom)) return [];
  const ends = piecesOf(town, kind).flatMap((piece) => lineOf(town, catalog, piece).ends);
  return ends.filter((end) => ends.filter((other) => same(other, end)).length === 1);
};

/**
 * The piece that starts at an end and goes one way, or undefined when something
 * is in its way.
 *
 * Half a tile off the grid, up to four tiles would do for the same picture. A
 * straight run keeps the nudge it has. A corner starts on the tile just past the
 * end, because the other choices can leave a yard that does not close.
 */
const pieceFrom = (town: Town, catalog: Catalog, kind: Kind, end: Point, step: Point): Piece | undefined => {
  const { asset, layer, except } = kind;
  const tiles = joinTiles(catalog, asset, town.custom);
  const last = piecesOf(town, kind).find((piece) => lineOf(town, catalog, piece).ends.some((other) => same(other, end)));
  if (!last || !tiles) return undefined;
  const line = lineOf(town, catalog, last);
  const across = step.x !== 0;
  const flip = across !== assetOf(catalog, asset, town.custom).cols > 1;
  const straight = across === line.across;
  const { cols, rows } = footprintOf(catalog, { asset, flip }, town.custom);
  const middle = along(end, step, tiles / 2);
  const back = { x: middle.x - cols / 2, y: middle.y - rows / 2 };
  const past = { x: Math.floor(end.x + Math.sign(end.x - line.middle.x) / 2), y: Math.floor(end.y + Math.sign(end.y - line.middle.y) / 2) };
  const choices: { piece: Piece; rank: number }[] = [];
  for (const x of new Set([Math.floor(back.x), Math.ceil(back.x)])) for (const y of new Set([Math.floor(back.y), Math.ceil(back.y)])) {
    const dx = Math.round((back.x - x - back.y + y) * 32);
    const dy = Math.round((back.x - x + back.y - y) * 16);
    const covers = past.x >= x && past.y >= y && past.x < x + cols && past.y < y + rows;
    const keeps = straight && dx === (last.dx ?? 0) && dy === (last.dy ?? 0);
    choices.push({ piece: { asset, x, y, layer, dx, dy, flip }, rank: keeps ? 0 : covers ? 1 : 2 });
  }
  return choices.toSorted((a, b) => a.rank - b.rank).map(({ piece }) => piece).find((piece) => !blockedBy(town, catalog, { ...piece, id: except ?? "" }));
};

/** Every place where another piece could join. */
export const joinSpots = (town: Town, catalog: Catalog, kind: Kind): JoinSpot[] => {
  const tiles = joinTiles(catalog, kind.asset, town.custom);
  const lines = piecesOf(town, kind).map((piece) => lineOf(town, catalog, piece));
  return openEnds(town, catalog, kind).flatMap((end) => STEPS.flatMap((step) => {
    const middle = along(end, step, tiles / 2);
    if (lines.some((line) => same(line.middle, middle))) return [];
    const piece = pieceFrom(town, catalog, kind, end, step);
    const from = lines.find((line) => line.ends.some((other) => same(other, end)));
    return piece ? [{ end, middle, aim: along(end, step, Math.min(1, tiles / 2)), straight: from?.across === (step.x !== 0), piece }] : [];
  }));
};

/** The joining place a tap means, or for a dragged piece the one nearest to its middle. */
export const nearestJoin = (spots: JoinSpot[], { x, y }: Point, by: "aim" | "middle" = "aim") => {
  let best: { spot: JoinSpot; score: number } | undefined;
  for (const spot of spots) {
    const distance = Math.hypot(spot[by].x - x, spot[by].y - y);
    const score = distance - (by === "aim" && spot.straight ? STRAIGHT_FIRST : 0);
    if (distance <= JOIN_REACH && (!best || score < best.score)) best = { spot, score };
  }
  return best?.spot;
};

/** A straight row from an end toward a point. It stops before anything in its way. */
export const rowFrom = (town: Town, catalog: Catalog, kind: Kind, end: Point, to: Point): Piece[] => {
  const tiles = joinTiles(catalog, kind.asset, town.custom);
  const [x, y] = [to.x - end.x, to.y - end.y];
  const step = Math.abs(x) > Math.abs(y) ? { x: Math.sign(x), y: 0 } : { x: 0, y: Math.sign(y) };
  const count = tiles ? Math.round(Math.max(Math.abs(x), Math.abs(y)) / tiles) : 0;
  const row: Piece[] = [];
  let grown = town;
  for (let index = 0; index < count; index++) {
    const piece = pieceFrom(grown, catalog, kind, along(end, step, index * tiles), step);
    if (!piece) break;
    row.push(piece);
    grown = { ...grown, objects: [...grown.objects, { ...piece, id: `row ${index}` }] };
  }
  return row;
};

/** The part of a picture that is not empty, in its own pixels. */
export interface Ink { x: number; y: number; width: number; height: number }

/**
 * The size a joining picture needs so that its pieces meet. One tile is 32 pixels
 * across and 16 down on the map; 5 more pixels let the posts of two pieces
 * overlap. "ink" is the part that is not empty, so an empty edge does not leave a
 * gap. The forms let the person change width and base from here.
 *
 * A picture whose left side is lower runs along the rows, like the built-in
 * fence. "turned" is for one whose right side is lower.
 */
export const joiningSize = (picture: { width: number; height: number }, tiles: number, turned = false, ink: Ink = { x: 0, y: 0, width: picture.width, height: picture.height }) => {
  const scale = (tiles * 32 + 5) / ink.width;
  return {
    width: Math.max(8, Math.round(picture.width * scale)),
    height: Math.max(8, Math.round(picture.height * scale)),
    cols: turned ? tiles : 1,
    rows: turned ? 1 : tiles,
    base: Math.round(tiles * 8 + 1 + (picture.height - ink.y - ink.height) * scale)
  };
};