import type { Asset, BuildingDef, NpcDef, Placement, Town, TownBundle } from "../contract/bundle.ts";

type Custom = Town["custom"];

/** The bundle's lists, arranged so that a code finds its entry directly. */
export interface Catalog { assets: Record<string, Asset>; buildings: Record<string, BuildingDef>; npcs: Record<string, NpcDef> }

const byCode = <T extends { code: string }>(items: T[]) => Object.fromEntries(items.map((item) => [item.code, item]));

export const openCatalog = ({ assets, buildings, npcs }: TownBundle["catalog"]): Catalog => ({ assets: byCode(assets), buildings: byCode(buildings), npcs: byCode(npcs) });

const missing: Asset = { name: "Picture", src: "", width: 64, height: 64, category: "custom", layer: 2 };

/**
 * The picture behind a code. When a code is used in more than one list, the
 * building wins, then the NPC, then the plain picture; Laravel uses the same order.
 */
const pictureOf = ({ assets, buildings, npcs }: Catalog, code: string): Asset => {
  const owner = Object.hasOwn(buildings, code) ? buildings[code] : Object.hasOwn(npcs, code) ? npcs[code] : undefined;
  if (owner) return { ...(assets[owner.asset] ?? missing), name: owner.name };
  return Object.hasOwn(assets, code) ? assets[code] : missing;
};

export const isKnown = ({ assets, buildings, npcs }: Catalog, code: string, custom: Custom = {}) => [assets, buildings, npcs, custom].some((list) => Object.hasOwn(list, code));

/** A picture with this browser's changes and display scale applied, ready to draw. */
export const assetOf = (catalog: Catalog, code: string, custom: Custom = {}) => {
  const asset: Asset = { ...pictureOf(catalog, code), ...custom[code] };
  const scale = asset.scale ?? 1;
  const span = (tiles: number) => Math.max(1, Math.ceil(tiles * scale));
  const cols = span(asset.cols ?? asset.width / 64);
  const rows = asset.rows ? span(asset.rows) : Math.min(cols, span(asset.height / 64));
  return { ...asset, scale, cols, rows, width: asset.width * scale, height: asset.height * scale, base: (asset.base ?? 0) * scale };
};

/** The picture of a placed thing, with columns and rows swapped when it is flipped. */
export const footprintOf = (catalog: Catalog, { asset, flip }: Pick<Placement, "asset" | "flip">, custom?: Custom) => {
  const size = assetOf(catalog, asset, custom);
  return flip ? { ...size, cols: size.rows, rows: size.cols } : size;
};

/** True for a building this user may open. Others never reach the browser. */
export const opensFor = ({ buildings }: Catalog, code: string) => Object.hasOwn(buildings, code);

export const isPerson = ({ npcs }: Catalog, code: string) => Object.hasOwn(npcs, code);

/** Codes the editors offer: ground, then buildings, then the rest. People and the bare building pictures are left out. */
export const paletteOf = ({ assets, buildings }: Catalog) => {
  const used = new Set(Object.values(buildings).map(({ asset }) => asset));
  const plain = Object.keys(assets).filter((code) => assets[code].category !== "characters" && !used.has(code));
  return [...plain.filter((code) => assets[code].layer === 1), ...Object.keys(buildings), ...plain.filter((code) => assets[code].layer !== 1)];
};