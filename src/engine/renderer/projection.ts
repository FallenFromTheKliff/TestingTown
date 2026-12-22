import type { Placement, Town } from "../contract/bundle.ts";
import { footprintOf, type Catalog } from "../grid/catalog.ts";

/** Half the width and half the height of one tile on screen, in map pixels. */
export const HALF_WIDTH = 32;
export const HALF_HEIGHT = 16;

/** Tile position to map position. Fractions are allowed, for people between two tiles. */
export const toScreen = (x: number, y: number) => ({ x: (x - y) * HALF_WIDTH, y: (x + y) * HALF_HEIGHT });

/** Map position back to a place in tiles, with its fraction. */
export const toTilePoint = (x: number, y: number) => ({ x: (x / HALF_WIDTH + y / HALF_HEIGHT) / 2, y: (y / HALF_HEIGHT - x / HALF_WIDTH) / 2 });

/** Map position back to the tile it falls on. */
export const toTile = (x: number, y: number): [number, number] => {
  const at = toTilePoint(x, y);
  return [Math.floor(at.x), Math.floor(at.y)];
};

const corner = (x: number, y: number) => { const at = toScreen(x, y); return `${at.x} ${at.y}`; };

export const outline = (x: number, y: number, cols: number, rows: number) => `M${corner(x, y)}L${corner(x + cols, y)}L${corner(x + cols, y + rows)}L${corner(x, y + rows)}Z`;

export const gridLines = (cols: number, rows: number) => [
  ...Array.from({ length: cols + 1 }, (_, i) => `M${corner(i, 0)}L${corner(i, rows)}`),
  ...Array.from({ length: rows + 1 }, (_, i) => `M${corner(0, i)}L${corner(cols, i)}`)
].join("");

type Size = { cols: number; rows: number; width: number; height: number; base: number };

/** Where a picture of this size is drawn when it stands on a tile. "left" is its middle. */
export const boxAt = ({ x, y, dx = 0, dy = 0 }: Pick<Placement, "x" | "y" | "dx" | "dy">, { cols, rows, width, height, base }: Size) => {
  const at = toScreen(x, y);
  return { left: at.x + (cols - rows) * HALF_HEIGHT + dx, bottom: at.y + (cols + rows) * HALF_HEIGHT / 2 + base + dy, width, height };
};

export const spriteBox = (catalog: Catalog, object: Placement, custom?: Town["custom"]) => boxAt(object, footprintOf(catalog, object, custom));

/** The frame that holds the whole map, with room for its wavy edge. cx and cy are its middle. */
export const mapBox = ({ cols, rows }: Pick<Town, "cols" | "rows">) => {
  const width = (cols + rows) * HALF_WIDTH + 116;
  const height = (cols + rows) * HALF_HEIGHT + 122;
  return { x: -rows * HALF_WIDTH - 58, y: -64, width, height, cx: width / 2 - rows * HALF_WIDTH - 58, cy: height / 2 - 64 };
};