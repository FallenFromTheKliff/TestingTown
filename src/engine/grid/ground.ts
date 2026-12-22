import type { Town } from "../contract/bundle.ts";

/** Where the two roads run, both across and down. A road is two tiles wide. */
export const CROSSINGS = [11, 24];

/** The ground picture of one tile: what was painted, or else road, sidewalk or grass by position. */
export const groundAt = ({ tiles, cols, rows }: Pick<Town, "tiles" | "cols" | "rows">, x: number, y: number) => {
  const tile = tiles[`${x},${y}`];
  if (tile) return tile;
  const near = (from: number, to: number) => CROSSINGS.some((line) => [x, y].some((value) => value >= line + from && value <= line + to));
  return near(0, 1) ? "road" : near(-1, 2) || Math.min(x, y, cols - 1 - x, rows - 1 - y) === 0 ? "sidewalk" : "grass";
};

/** Top corners of the 2 by 2 intersections, both the natural ones and the painted ones. */
export const crossingsOf = (town: Town) => {
  const corners = (x: number, y: number) => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
  const natural = CROSSINGS.flatMap((x) => CROSSINGS.map((y) => [x, y])).filter(([x, y]) => corners(x, y).every(([a, b]) => !town.tiles[`${a},${b}`]));
  const painted = Object.entries(town.tiles).filter(([, tile]) => tile === "intersection").map(([key]) => key.split(",").map(Number)).filter(([x, y]) => corners(x, y).slice(1).every(([a, b]) => town.tiles[`${a},${b}`] === "road"));
  return [...natural, ...painted].filter(([x, y]) => x + 1 < town.cols && y + 1 < town.rows);
};