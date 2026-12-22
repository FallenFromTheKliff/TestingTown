import type { Asset, Placement, Town } from "../contract/bundle";
import { assetOf, footprintOf, type Catalog } from "./catalog";
import { blockedBy } from "./edits";

export const MAX_JOIN_TILES = 4;
const JOIN_REACH = 1.25;
const STRAIGHT_FIRST = 0.25;
const STEPS = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];

export interface Point { x: number; y: number };
export type Piece = Omit<Placement, "id">;
interface Kind { asset: string; layer: number; except?: string };
export interface JoinSpot { aim: Point; middle: Point; straight: boolean; piece: Piece };
export interface JoinShape { tiles: number; turned: boolean; grow: number; push: number };
type Size = Pick<Asset, "width" | "height" | "cols" | "rows" | "base">;

const keyOf = ({ x, y }: Point) => `${x},${y}`;
const along = ({ x, y }: Point, step: Point, tiles: number): Point => ({ x: x + step.x * tiles, y: y + step.y * tiles });

export const joinTiles = (catalog: Catalog, asset: string, custom?: Town["custom"]) => {
  const { joins, layer, cols, rows } = assetOf(catalog, asset, custom);
  return joins && layer > 1 && Math.min(cols, rows) === 1 && Math.max(cols, rows) <= MAX_JOIN_TILES ? Math.max(cols, rows) : 0;
};

const lineOf = (town: Town, catalog: Catalog, piece: Piece) => {
  const { cols, rows } = footprintOf(catalog, piece, town.custom);
  const { x, y, dx = 0, dy = 0, flip } = piece;
  const across = assetOf(catalog, piece.asset, town.custom).cols > 1 !== Boolean(flip);
  const middle = { x: x + cols / 2 + dy / 32 + dx / 64, y: y + rows / 2 + dy / 32 - dx / 64 };
  const half = Math.max(cols, rows) / 2;
  const step = across ? STEPS[1] : STEPS[2];
  return { piece, across, middle, ends: [along(middle, step, -half), along(middle, step, half)] };
};
type Line = ReturnType<typeof lineOf>;
const linesOf = (town: Town, catalog: Catalog, { asset, layer, except }: Kind) => town.objects.filter((object) => object.asset === asset && object.layer === layer && object.id !== except).map((object) => lineOf(town, catalog, object));

export const middleOf = (town: Town, catalog: Catalog, piece: Piece) => lineOf(town, catalog, piece).middle;

const firstByEnd = (lines: Line[]) => new Map(lines.toReversed().flatMap((line) => line.ends.map((end) => [keyOf(end), line] as const)));

const openEndsOf = (lines: Line[]) => {
  const counts = new Map<string, number>();
  const ends = lines.flatMap((line) => line.ends);
  ends.forEach((end) => counts.set(keyOf(end), (counts.get(keyOf(end)) ?? 0) + 1));
  return ends.filter((end) => counts.get(keyOf(end)) === 1);
};

export const openEnds = (town: Town, catalog: Catalog, kind: Kind) => joinTiles(catalog, kind.asset, town.custom) ? openEndsOf(linesOf(town, catalog, kind)) : [];

const pieceFrom = (town: Town, catalog: Catalog, { asset, layer, except = "" }: Kind, line: Line, end: Point, step: Point) => {
  const across = step.x !== 0;
  const flip = across !== assetOf(catalog, asset, town.custom).cols > 1;
  const { cols, rows } = footprintOf(catalog, { asset, flip }, town.custom);
  const middle = along(end, step, Math.max(cols, rows) / 2);
  const back = { x: middle.x - cols / 2, y: middle.y - rows / 2 };
  const past = { x: Math.floor(end.x + Math.sign(end.x - line.middle.x) / 2), y: Math.floor(end.y + Math.sign(end.y - line.middle.y) / 2) };
  const choices: { piece: Piece; rank: number }[] = [];
  for (const x of new Set([Math.floor(back.x), Math.ceil(back.x)])) for (const y of new Set([Math.floor(back.y), Math.ceil(back.y)])) {
    const dx = Math.round((back.x - x - back.y + y) * 32);
    const dy = Math.round((back.x - x + back.y - y) * 16);
    const covers = past.x >= x && past.y >= y && past.x < x + cols && past.y < y + rows;
    const keeps = across === line.across && dx === (line.piece.dx ?? 0) && dy === (line.piece.dy ?? 0);
    choices.push({ piece: { asset, x, y, layer, dx, dy, flip }, rank: keeps ? 0 : covers ? 1 : 2 });
  }
  return choices.toSorted((a, b) => a.rank - b.rank).find(({ piece }) => !blockedBy(town, catalog, { ...piece, id: except }))?.piece;
};

export const joinSpots = (town: Town, catalog: Catalog, kind: Kind): JoinSpot[] => {
  const tiles = joinTiles(catalog, kind.asset, town.custom);
  if (!tiles) return [];
  const lines = linesOf(town, catalog, kind);
  const middles = new Set(lines.map((line) => keyOf(line.middle)));
  const byEnd = firstByEnd(lines);
  return openEndsOf(lines).flatMap((end) => STEPS.flatMap((step) => {
    const middle = along(end, step, tiles / 2);
    const line = byEnd.get(keyOf(end))!;
    const piece = middles.has(keyOf(middle)) ? undefined : pieceFrom(town, catalog, kind, line, end, step);
    return piece ? [{ middle, aim: along(end, step, Math.min(1, tiles / 2)), straight: line.across === (step.x !== 0), piece }] : [];
  }));
};

export const nearestJoin = (spots: JoinSpot[], { x, y }: Point, by: "aim" | "middle" = "aim") => spots
  .map((spot) => ({ spot, distance: Math.hypot(spot[by].x - x, spot[by].y - y), lead: by === "aim" && spot.straight ? STRAIGHT_FIRST : 0 }))
  .filter(({ distance }) => distance <= JOIN_REACH)
  .toSorted((a, b) => a.distance - a.lead - b.distance + b.lead)[0]?.spot;

export const rowFrom = (town: Town, catalog: Catalog, kind: Kind, end: Point, to: Point) => {
  const tiles = joinTiles(catalog, kind.asset, town.custom);
  const [x, y] = [to.x - end.x, to.y - end.y];
  const step = Math.abs(x) > Math.abs(y) ? { x: Math.sign(x), y: 0 } : { x: 0, y: Math.sign(y) };
  const count = tiles ? Math.round(Math.max(Math.abs(x), Math.abs(y)) / tiles) : 0;
  const byEnd = firstByEnd(linesOf(town, catalog, kind));
  const row: Piece[] = [];
  let grown = town;
  for (let index = 0; index < count; index++) {
    const from = along(end, step, index * tiles);
    const line = byEnd.get(keyOf(from));
    const piece = line && pieceFrom(grown, catalog, kind, line, from, step);
    if (!piece) break;
    row.push(piece);
    const added = lineOf(town, catalog, piece);
    added.ends.forEach((next) => { if (!byEnd.has(keyOf(next))) byEnd.set(keyOf(next), added); });
    grown = { ...grown, objects: [...grown.objects, { ...piece, id: `row ${index}` }] };
  }
  return row;
};

export const joiningSize = (picture: { width: number; height: number }, tiles: number, turned = false, art = { x: 0, y: 0, ...picture }): Size => {
  const scale = (tiles * 32 + 5) / art.width;
  return {
    width: Math.max(8, Math.round(picture.width * scale)),
    height: Math.max(8, Math.round(picture.height * scale)),
    cols: turned ? tiles : 1,
    rows: turned ? 1 : tiles,
    base: Math.round(tiles * 8 + 1 + (picture.height - art.y - art.height) * scale)
  };
};

export const adjustedSize = (size: Size, { grow, push }: JoinShape): Size => {
  const width = Math.max(8, size.width + grow);
  return { ...size, width, height: Math.max(8, Math.round(size.height * width / size.width)), base: (size.base ?? 0) + push };
};