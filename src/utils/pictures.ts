import { inspectPicture, openPicture, shrinkPicture, sizeOf, type Art } from "../engine/renderer/picture";

import type { Asset } from "../engine/contract/bundle";

const WIDEST = 192;

export interface Picture {
  image: HTMLImageElement;
  width: number;
  height: number;
  art: Art;
  turned: boolean;
}

export const loadPicture = async (file: File): Promise<Picture> => {
  const image = await openPicture(file);
  const size = sizeOf(image);
  const { art, turned } = inspectPicture(image) ?? { art: { x: 0, y: 0, ...size }, turned: false };
  return { image, ...size, art, turned };
};

export const pictureName = ({ name }: File) => name.replace(/\.\w+$/, "");

export const categoriesOn = (layer: number) => (layer === 1 ? ["tiles", "roads"] : ["decoration", "buildings", "characters"]);

export const sizeOn = ({ width, height, art }: Picture, layer: number) => {
  if (layer === 1) return { width: 64, height: 64, cols: 1, rows: 1 };
  const fit = Math.min(1, WIDEST / width);
  const cols = (art.width * fit) / 64;
  return { width: Math.round(width * fit), height: Math.round(height * fit), cols, rows: Math.min(cols, (art.height * fit) / 64) };
};

export const assetFrom = (picture: Picture, details: Pick<Asset, "name" | "category" | "layer">): Asset => {
  const size = sizeOn(picture, details.layer);
  return { ...details, src: shrinkPicture(picture.image, size), ...size };
};