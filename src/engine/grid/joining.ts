import type { Asset, Placement, Town } from "../contract/bundle";
import { assetOf, footprintOf, joinTiles, kindOf, lineOf, type Catalog, type Line } from "./catalog";
import { blockedBy, placeObject } from "./edits";

const OPEN_REACH = 1.25;
const JOINT_REACH = 0.75;
const STRAIGHT_FIRST = 0.25;
const STEPS = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 }
];

export interface Point {
  x: number;
  y: number;
}
export interface Joint extends Point {
  open: boolean;
}
export type Piece = Omit<Placement, "id">;
interface Kind {
  asset: string;
  layer: number;
  except?: string;
}
export interface JoinSpot {
  aim: Point;
  middle: Point;
  reach: number;
  lead: number;
  piece: Piece;
}
export interface JoinShape {
  tiles: number;
  turned: boolean;
  grow: number;
  push: number;
}
type Size = Pick<Asset, "width" | "height" | "cols" | "rows" | "base">;

const keyOf = ({ x, y }: Point) => `${x},${y}`;
const along = ({ x, y }: Point, step: Point, tiles: number): Point => ({ x: x + step.x * tiles, y: y + step.y * tiles });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

const linesOf = (town: Town, catalog: Catalog, { layer, except }: Pick<Kind, "layer" | "except">, asset?: string) =>
  town.objects
    .filter(
      (object) =>
        object.layer === layer &&
        object.id !== except &&
        (asset ? kindOf(object.asset) === kindOf(asset) : joinTiles(catalog, object.asset, town.custom))
    )
    .map((object) => lineOf(catalog, object, town.custom));

const meetingsOf = (lines: Line[]) => {
  const meetings = new Map<string, { end: Point; lines: Line[] }>();
  for (const line of lines) {
    for (const end of line.ends) {
      const meeting = meetings.get(keyOf(end));
      if (meeting) meeting.lines.push(line);
      else meetings.set(keyOf(end), { end, lines: [line] });
    }
  }
  return meetings;
};

export const jointsOf = (town: Town, catalog: Catalog, kind: Kind): Joint[] =>
  joinTiles(catalog, kind.asset, town.custom)
    ? [...meetingsOf(linesOf(town, catalog, kind, kind.asset)).values()].map(({ end, lines }) => ({
        ...end,
        open: lines.length === 1
      }))
    : [];

const pieceAt = (town: Town, catalog: Catalog, { asset, layer }: Kind, end: Point, step: Point): Piece => {
  const flip = (step.x !== 0) !== assetOf(catalog, asset, town.custom).cols > 1;
  const { cols, rows } = footprintOf(catalog, { asset, flip }, town.custom);
  const middle = along(end, step, Math.max(cols, rows) / 2);
  const [left, top] = [middle.x - cols / 2, middle.y - rows / 2];
  const [x, y] = [Math.round(left), Math.round(top)];
  return { asset, x, y, layer, dx: Math.round((left - x - top + y) * 32), dy: Math.round((left - x + top - y) * 16), flip };
};

const isFree = (town: Town, catalog: Catalog, { except = "" }: Kind, piece: Piece) =>
  !blockedBy(town, catalog, { ...piece, id: except });

export const joinSpots = (town: Town, catalog: Catalog, kind: Kind): JoinSpot[] => {
  const tiles = joinTiles(catalog, kind.asset, town.custom);
  if (!tiles) return [];
  return [...meetingsOf(linesOf(town, catalog, kind, kind.asset)).values()].flatMap(({ end, lines }) =>
    STEPS.flatMap((step) => {
      const piece = pieceAt(town, catalog, kind, end, step);
      const open = lines.length === 1;
      const lead = open && lines[0].across === (step.x !== 0) ? STRAIGHT_FIRST : 0;
      if (!isFree(town, catalog, kind, piece)) return [];
      return {
        middle: along(end, step, tiles / 2),
        aim: along(end, step, Math.min(1, tiles / 2)),
        reach: open ? OPEN_REACH : JOINT_REACH,
        lead,
        piece
      };
    })
  );
};

export const nearestJoin = (spots: JoinSpot[], point: Point, by: "aim" | "middle" = "aim") =>
  spots
    .map((spot) => ({ spot, away: distance(spot[by], point) }))
    .filter(({ spot, away }) => away <= spot.reach)
    .map(({ spot, away }) => ({ spot, away: by === "aim" ? away - spot.lead : away }))
    .toSorted((a, b) => a.away - b.away)[0]?.spot;

export const loosePiece = (town: Town, catalog: Catalog, kind: Kind & Pick<Piece, "flip">, middle: Point) => {
  const { asset, flip } = kind;
  const { cols, rows } = footprintOf(catalog, { asset, flip }, town.custom);
  const nearest = linesOf(town, catalog, kind).toSorted((a, b) => distance(a.middle, middle) - distance(b.middle, middle))[0];
  const joint = nearest?.ends[0] ?? { x: 0.5, y: 0 };
  const step = assetOf(catalog, asset, town.custom).cols > 1 !== Boolean(flip) ? STEPS[1] : STEPS[2];
  const start = along(middle, step, Math.max(cols, rows) / -2);
  const end = { x: joint.x + Math.round(start.x - joint.x), y: joint.y + Math.round(start.y - joint.y) };
  return pieceAt(town, catalog, kind, end, step);
};

export const turnedPiece = (town: Town, catalog: Catalog, { id, ...piece }: Placement) => {
  const kind = { asset: piece.asset, layer: piece.layer, except: id };
  const { middle, ends } = lineOf(catalog, piece, town.custom);
  const meetings = meetingsOf(linesOf(town, catalog, kind, piece.asset));
  const turns = ends
    .filter((end) => meetings.has(keyOf(end)))
    .flatMap((end) =>
      [1, -1].map((side) => ({ end, step: { x: Math.sign(middle.y - end.y) * side, y: Math.sign(middle.x - end.x) * side } }))
    );
  if (!turns.length) return loosePiece(town, catalog, { ...kind, flip: !piece.flip }, middle);
  const pieces = turns.map(({ end, step }) => pieceAt(town, catalog, kind, end, step));
  return pieces.find((turned) => isFree(town, catalog, kind, turned)) ?? pieces[0];
};

export const rowFrom = (town: Town, catalog: Catalog, kind: Kind, end: Point, to: Point) => {
  const tiles = joinTiles(catalog, kind.asset, town.custom);
  const [x, y] = [to.x - end.x, to.y - end.y];
  const step = Math.abs(x) > Math.abs(y) ? { x: Math.sign(x), y: 0 } : { x: 0, y: Math.sign(y) };
  const count = tiles ? Math.round(Math.max(Math.abs(x), Math.abs(y)) / tiles) : 0;
  const row: Piece[] = [];
  let grown = town;
  for (let index = 0; index < count; index++) {
    const piece = pieceAt(grown, catalog, kind, along(end, step, index * tiles), step);
    const next = placeObject(grown, catalog, { ...piece, id: `row ${index}` });
    if (typeof next === "string") break;
    row.push(piece);
    grown = next;
  }
  return row;
};

export const joiningSize = (
  picture: { width: number; height: number },
  tiles: number,
  turned = false,
  art = { x: 0, y: 0, ...picture }
): Size => {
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
  return { ...size, width, height: Math.max(8, Math.round((size.height * width) / size.width)), base: (size.base ?? 0) + push };
};