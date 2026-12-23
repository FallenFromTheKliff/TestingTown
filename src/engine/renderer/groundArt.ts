import type { Theme, Town } from "../contract/bundle";
import { assetOf, type Catalog } from "../grid/catalog";
import { corners, crossingsOf, groundAt } from "../grid/ground";

const plainTiles: Record<string, string> = {
  grass: "grass-tile",
  sidewalk: "sidewalk-tile",
  walkway: "sidewalk-tile",
  road: "road-tile",
  intersection: "intersection"
};

export const tileSrc = (file: string, theme: Theme = "neobrutalist") => `/assets/baseplate/${theme}/${file}.svg`;
export const tileOf = (catalog: Catalog, code: string, theme: Theme, custom?: Town["custom"]) =>
  theme === "minimalist" && code in plainTiles ? tileSrc(plainTiles[code], theme) : assetOf(catalog, code, custom).src;

export const groundOf = (town: Omit<Town, "version" | "objects">, catalog: Catalog, theme: Theme) => {
  const { cols, rows, custom } = town;
  const plain = theme === "minimalist";
  const crossings = crossingsOf(town);
  const crossed = new Set(crossings.flatMap(([x, y]) => corners(x, y).map(String)));
  const surfaceAt = (x: number, y: number) => {
    const tile = groundAt(town, x, y);
    return tile === "walkway" ? "grass" : tile === "intersection" ? "road" : tile;
  };
  const roadArt = (x: number, y: number): [string, number] => {
    const sides = [
      [x, y + 1],
      [x - 1, y],
      [x, y - 1],
      [x + 1, y]
    ];
    const crossing = sides.findIndex((side) => crossed.has(String(side)));
    if (crossed.has(`${x},${y}`)) return ["road-tile", 0];
    if (crossing >= 0) return ["road-crosswalk-tile", crossing % 2];
    const [south, west, north, east] = sides.map(([a, b]) => surfaceAt(a, b) === "road");
    const across = (west || east) && north !== south;
    const down = (north || south) && west !== east;
    if (across === down || (across ? x : y) % 2) return ["road-tile", 0];
    return ["road-lane-tile", across ? (south ? 0 : 2) : west ? 1 : 3];
  };
  const artOf = (x: number, y: number): [string, number] => {
    const tile = groundAt(town, x, y);
    if (plain) {
      const [file, turns] = tile === "road" ? roadArt(x, y) : ["", 0];
      if (file === "road-crosswalk-tile") return [tileSrc(file, theme), turns];
      return [
        tile === "grass"
          ? tileSrc(["grass-tile", "grass-tile-variant-2", "grass-tile-variant-3"][(x * 7 + y * 13) % 3], theme)
          : tileOf(catalog, tile === "intersection" ? "road" : tile, theme, custom),
        0
      ];
    }
    if (tile === "grass") {
      const rare = x % 6 === 4 && y % 6 === 4;
      return [tileSrc((x + y) % 2 ? "grass-tile-variant-2" : rare ? "grass-tile-variant-3" : "grass-tile"), 0];
    }
    if (tile === "sidewalk" && (x + y * 2) % 7 === 0) return [tileSrc("sidewalk-tile-variant-2"), 0];
    if (surfaceAt(x, y) !== "road") return [assetOf(catalog, tile, custom).src, 0];
    const [file, turns] = roadArt(x, y);
    return [tileSrc(file), turns];
  };
  const tiles: Record<string, { src: string; turns: number; d: string }> = {};
  let edges = plain ? "" : `M0 0H${cols * 64}V${rows * 64}H0Z`;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const [src, turns] = artOf(x, y);
      const tile = (tiles[`${src}${turns}`] ??= { src, turns, d: "" });
      tile.d += `M${x * 64 - 0.5} ${y * 64 - 0.5}h65v65h-65z`;
      if (x && surfaceAt(x, y) !== surfaceAt(x - 1, y)) edges += `M${x * 64} ${y * 64}v64`;
      if (y && surfaceAt(x, y) !== surfaceAt(x, y - 1)) edges += `M${x * 64} ${y * 64}h64`;
    }
  }
  return { tiles: Object.values(tiles), edges, crossings: plain ? crossings : [] };
};

const wave = (n: number) => 36 + Math.sin(n * 1.9) * 9 + Math.sin(n * 4.7) * 6;
export const rimOf = (cols: number, rows: number, straight = false) => {
  const [w, h] = [cols * 64 + 36, rows * 64 + 36];
  const plan = straight
    ? [
        [
          [-36, -36],
          [w, -36]
        ],
        [
          [w, -36],
          [w, h]
        ],
        [
          [w, h],
          [-36, h]
        ],
        [
          [-36, h],
          [-36, -36]
        ]
      ]
    : [
        Array.from({ length: cols + 1 }, (_, i) => [i * 64, -wave(i)]),
        Array.from({ length: rows + 1 }, (_, i) => [cols * 64 + wave(i + 9), i * 64]),
        Array.from({ length: cols + 1 }, (_, i) => [(cols - i) * 64, rows * 64 + wave(i + 5)]),
        Array.from({ length: rows + 1 }, (_, i) => [-wave(i + 3), (rows - i) * 64])
      ];
  const [back, right, front, left] = plan.map((edge) => edge.map(([x, y]) => [(x - y) / 2, (x + y) / 4]));
  const cut = [back.at(-1)!, ...right, ...front, left[0]];
  const side = (depth: number) => `M${[...cut, ...cut.toReversed().map(([x, y]) => [x, y + depth])].join("L")}Z`;
  return {
    top: `M${[...back, ...right, ...front, ...left].join("L")}Z`,
    grass: side(11),
    soil: side(32),
    stones: [right, front]
      .flatMap((edge) => edge.filter((_, i) => i % 4 === 2))
      .map(([x, y]) => `M${x - 8} ${y + 22}l4-5h8l4 5-4 5h-8Z`)
      .join("")
  };
};