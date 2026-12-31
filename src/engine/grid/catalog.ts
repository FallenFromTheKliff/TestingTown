import { MAX_JOIN_TILES, type Asset, type Placement, type Town } from "../contract/bundle";

type Custom = Town["custom"];

export interface Catalog {
  assets: Record<string, Asset>;
  buildings: Record<string, { name: string }>;
  villagers: Record<string, { name: string; image: string }>;
}

const missing: Asset = { name: "Picture", src: "", width: 64, height: 64, category: "custom", layer: 2 };

export const kindOf = (code: string) => code.replace(/^(neo|min)-/, "");
export const isBuilding = ({ buildings }: Catalog, code: string) => Object.hasOwn(buildings, kindOf(code));
export const isVillager = ({ villagers }: Catalog, code: string) => Object.hasOwn(villagers, code);
export const isKnown = ({ assets, villagers }: Catalog, code: string, custom: Custom = {}) =>
  [assets, villagers, custom].some((list) => Object.hasOwn(list, code));

const pictureOf = (catalog: Catalog, code: string): Asset => {
  const { assets, villagers } = catalog;
  if (isVillager(catalog, code)) return { ...assets[villagers[code].image], name: villagers[code].name };
  return Object.hasOwn(assets, code) ? assets[code] : missing;
};

export const assetOf = (catalog: Catalog, code: string, custom: Custom = {}) => {
  const asset: Asset = { ...pictureOf(catalog, code), ...custom[code] };
  const scale = asset.scale ?? 1;
  const joins = Boolean(asset.joins) && scale >= 1;
  const span = (tiles: number) => Math.max(1, Math.ceil(joins ? tiles : tiles * scale));
  const cols = span(asset.cols ?? asset.width / 64);
  const rows = asset.rows ? span(asset.rows) : Math.min(cols, span(asset.height / 64));
  return {
    ...asset,
    joins,
    scale,
    cols,
    rows,
    width: asset.width * scale,
    height: asset.height * scale,
    base: (asset.base ?? 0) * scale,
    shift: (asset.shift ?? 0) * scale
  };
};

export const footprintOf = (catalog: Catalog, { asset, flip }: Pick<Placement, "asset" | "flip">, custom?: Custom) => {
  const size = assetOf(catalog, asset, custom);
  return flip ? { ...size, cols: size.rows, rows: size.cols } : size;
};

export const joinTiles = (catalog: Catalog, asset: string, custom?: Custom) => {
  const { joins, layer, cols, rows } = assetOf(catalog, asset, custom);
  return joins && layer > 1 && Math.min(cols, rows) === 1 && Math.max(cols, rows) <= MAX_JOIN_TILES ? Math.max(cols, rows) : 0;
};

export const spotOf = (catalog: Catalog, object: Pick<Placement, "asset" | "flip" | "x" | "y" | "dx" | "dy">, custom?: Custom) => {
  const { asset, x, y, dx = 0, dy = 0 } = object;
  const { cols, rows } = footprintOf(catalog, object, custom);
  return joinTiles(catalog, asset, custom) ? { x: x + dy / 32 + dx / 64, y: y + dy / 32 - dx / 64, cols, rows } : { x, y, cols, rows };
};

export const lineOf = (catalog: Catalog, piece: Omit<Placement, "id">, custom?: Custom) => {
  const { x, y, cols, rows } = spotOf(catalog, piece, custom);
  const across = assetOf(catalog, piece.asset, custom).cols > 1 !== Boolean(piece.flip);
  const middle = { x: x + cols / 2, y: y + rows / 2 };
  const ends = across
    ? [
        { x, y: middle.y },
        { x: x + cols, y: middle.y }
      ]
    : [
        { x: middle.x, y },
        { x: middle.x, y: y + rows }
      ];
  return { across, middle, ends };
};
export type Line = ReturnType<typeof lineOf>;