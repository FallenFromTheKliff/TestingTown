import type { Town } from "../contract/bundle.ts";
import { assetOf, type Catalog } from "../grid/catalog.ts";
import { groundAt } from "../grid/ground.ts";

/**
 * Plain grass is drawn with three pictures so it does not look like a pattern.
 * The two others are found by file name beside the first; if grass is given a
 * different picture, all three are that picture.
 */
const grassSources = (src: string) => [src, ...["2", "3"].map((variant) => src.replace(/grass-tile\.svg$/, `grass-tile-variant-${variant}.svg`))];

/** The whole ground as one shape per picture, on a flat map of 64 by 64 tiles. */
export const groundPaths = (town: Town, catalog: Catalog) => {
  const grass = grassSources(assetOf(catalog, "grass", town.custom).src);
  const paths: Record<string, string> = { [grass[0]]: "" };
  for (let y = 0; y < town.rows; y++) for (let x = 0; x < town.cols; x++) {
    const tile = groundAt(town, x, y);
    const src = tile === "grass" ? grass[(x * 7 + y * 13) % 3] : assetOf(catalog, tile === "intersection" ? "road" : tile, town.custom).src;
    paths[src] = `${paths[src] ?? ""}M${x * 64} ${y * 64}h64v64h-64z`;
  }
  return { grass: grass[0], paths: Object.entries(paths) };
};

/** The wavy edge around the map. */
export const rimPath = (cols: number, rows: number) => {
  const wave = (n: number) => 36 + Math.sin(n * 1.9) * 9 + Math.sin(n * 4.7) * 6;
  return `M${[
    ...Array.from({ length: cols + 1 }, (_, i) => `${i * 64} ${-wave(i)}`),
    ...Array.from({ length: rows + 1 }, (_, i) => `${cols * 64 + wave(i + 9)} ${i * 64}`),
    ...Array.from({ length: cols + 1 }, (_, i) => `${(cols - i) * 64} ${rows * 64 + wave(i + 5)}`),
    ...Array.from({ length: rows + 1 }, (_, i) => `${-wave(i + 3)} ${(rows - i) * 64}`)
  ].join("L")}Z`;
};