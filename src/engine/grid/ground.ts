import type { Town } from "../contract/bundle";

export const CROSSINGS = [11, 24];

export const groundAt = ({ tiles, cols, rows }: Pick<Town, "tiles" | "cols" | "rows">, x: number, y: number) => {
  const tile = tiles[`${x},${y}`];
  if (tile) return tile;
  const near = (from: number, to: number) =>
    CROSSINGS.some((line) => [x, y].some((value) => value >= line + from && value <= line + to));
  return near(0, 1) ? "road" : near(-1, 2) || Math.min(x, y, cols - 1 - x, rows - 1 - y) === 0 ? "sidewalk" : "grass";
};

export const corners = (x: number, y: number) => [
  [x, y],
  [x + 1, y],
  [x, y + 1],
  [x + 1, y + 1]
];

export const crossingsOf = ({ tiles, cols, rows }: Pick<Town, "tiles" | "cols" | "rows">) => {
  const natural = CROSSINGS.flatMap((x) => CROSSINGS.map((y) => [x, y])).filter(([x, y]) =>
    corners(x, y).every(([a, b]) => !tiles[`${a},${b}`])
  );
  const painted = Object.entries(tiles)
    .filter(([, tile]) => tile === "intersection")
    .map(([key]) => key.split(",").map(Number))
    .filter(([x, y]) =>
      corners(x, y)
        .slice(1)
        .every(([a, b]) => tiles[`${a},${b}`] === "road")
    );
  return [...natural, ...painted].filter(([x, y]) => x + 1 < cols && y + 1 < rows);
};