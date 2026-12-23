export const TOWN_VERSION = 6;
export const MIN_SIZE = 4;
export const MAX_SIZE = 64;
export const MAX_NUDGE = 32;
export const MAX_JOIN_TILES = 4;
export const LAYERS = [
  { level: 3, name: "Top" },
  { level: 2, name: "Objects" },
  { level: 1, name: "Ground" }
];

export type Theme = "neobrutalist" | "minimalist";
export interface Placement {
  id: string;
  asset: string;
  x: number;
  y: number;
  layer: number;
  dx?: number;
  dy?: number;
  flip?: boolean;
}
export interface Asset {
  name: string;
  src: string;
  width: number;
  height: number;
  category: string;
  layer: number;
  cols?: number;
  rows?: number;
  base?: number;
  shift?: number;
  scale?: number;
  joins?: boolean;
}
export interface Town {
  version: number;
  cols: number;
  rows: number;
  tiles: Record<string, string>;
  objects: Placement[];
  custom?: Record<string, Partial<Asset>>;
}