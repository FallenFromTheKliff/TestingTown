import type { CSSProperties } from "react";

import type { Placement, Town } from "../contract/bundle";
import { footprintOf, spotOf, type Catalog } from "../grid/catalog";

export const HALF_WIDTH = 32;
export const HALF_HEIGHT = 16;

type Size = Pick<Town, "cols" | "rows">;

export const toScreen = (x: number, y: number) => ({ x: (x - y) * HALF_WIDTH, y: (x + y) * HALF_HEIGHT });
export const toTile = (x: number, y: number) => ({
  x: (x / HALF_WIDTH + y / HALF_HEIGHT) / 2,
  y: (y / HALF_HEIGHT - x / HALF_WIDTH) / 2
});

const corner = (x: number, y: number) => `${(x - y) * HALF_WIDTH} ${(x + y) * HALF_HEIGHT}`;
export const outline = (x: number, y: number, cols: number, rows: number) =>
  `M${corner(x, y)}L${corner(x + cols, y)}L${corner(x + cols, y + rows)}L${corner(x, y + rows)}Z`;
export const gridLines = (cols: number, rows: number) =>
  [
    ...Array.from({ length: cols + 1 }, (_, i) => `M${corner(i, 0)}L${corner(i, rows)}`),
    ...Array.from({ length: rows + 1 }, (_, i) => `M${corner(0, i)}L${corner(cols, i)}`)
  ].join("");

export const spriteBox = (
  catalog: Catalog,
  object: Pick<Placement, "asset" | "flip" | "x" | "y" | "dx" | "dy">,
  custom?: Town["custom"]
) => {
  const { x, y, dx = 0, dy = 0, flip } = object;
  const { name, src, cols, rows, width, height, base, shift } = footprintOf(catalog, object, custom);
  return {
    name,
    src,
    width,
    height,
    left: (x - y) * HALF_WIDTH + (cols - rows) * HALF_HEIGHT + dx + (flip ? -shift : shift),
    bottom: (x + y) * HALF_HEIGHT + ((cols + rows) * HALF_HEIGHT) / 2 + base + dy
  };
};

export const mapBox = ({ cols, rows }: Size) => {
  const width = (cols + rows) * HALF_WIDTH + 116;
  const height = (cols + rows) * HALF_HEIGHT + 122;
  return { x: -rows * HALF_WIDTH - 58, y: -64, width, height, cx: width / 2 - rows * HALF_WIDTH - 58, cy: height / 2 - 64 };
};

export const anchorOnMap = (town: Size, x: number, y: number): CSSProperties => {
  const { cx, cy } = mapBox(town);
  return { left: `calc(50% + ${x - cx} * var(--zoom) * var(--unit))`, top: `calc(50% + ${y - cy} * var(--zoom) * var(--unit))` };
};

export const byDepth = (catalog: Catalog, objects: Placement[], custom?: Town["custom"]) =>
  objects
    .map((object) => {
      const { x, y, cols, rows } = spotOf(catalog, object, custom);
      return { object, depth: x + y + (cols + rows) / 2 + object.layer / 10 };
    })
    .toSorted((a, b) => a.depth - b.depth);