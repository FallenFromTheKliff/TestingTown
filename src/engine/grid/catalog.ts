import type { Asset, Placement, Town } from "../contract/bundle";

type Custom = Town["custom"];

export interface Catalog {
  assets: Record<string, Asset>;
  buildings: Record<string, { name: string }>;
  villagers: Record<string, { name: string; image: string }>;
}

const missing: Asset = { name: "Picture", src: "", width: 64, height: 64, category: "custom", layer: 2 };

export const isBuilding = ({ buildings }: Catalog, code: string) => Object.hasOwn(buildings, code);
export const isVillager = ({ villagers }: Catalog, code: string) => Object.hasOwn(villagers, code);
export const isKnown = ({ assets, villagers }: Catalog, code: string, custom: Custom = {}) => [assets, villagers, custom].some((list) => Object.hasOwn(list, code));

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
  return { ...asset, joins, scale, cols, rows, width: asset.width * scale, height: asset.height * scale, base: (asset.base ?? 0) * scale };
};

export const footprintOf = (catalog: Catalog, { asset, flip }: Pick<Placement, "asset" | "flip">, custom?: Custom) => {
  const size = assetOf(catalog, asset, custom);
  return flip ? { ...size, cols: size.rows, rows: size.cols } : size;
};