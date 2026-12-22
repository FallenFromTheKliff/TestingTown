import { useMemo } from "react";

import type { Asset, Town } from "../contract/bundle.ts";
import type { Catalog } from "../grid/catalog.ts";
import { MAX_JOIN_TILES, openEnds, rowFrom } from "../grid/joining.ts";
import { mapBox } from "./projection.ts";
import TownMap from "./TownMap.tsx";

const CODE = "joining-preview";

/** Three pieces in a row and one around the corner, on plain grass. */
const sampleTown = (catalog: Catalog, picture: Asset): Town => {
  const tiles = Math.min(MAX_JOIN_TILES, Math.max(picture.cols ?? 1, picture.rows ?? 1));
  const across = (picture.cols ?? 1) > 1;
  const size = tiles * 3 + 4;
  const [middle, start] = [Math.floor(size / 2), Math.floor(size / 2 - tiles * 1.5)];
  const kind = { asset: CODE, layer: picture.layer };
  const grass = Object.fromEntries(Array.from({ length: size * size }, (_, index) => [`${index % size},${Math.floor(index / size)}`, "grass"]));
  let town: Town = { version: 0, cols: size, rows: size, tiles: grass, custom: { [CODE]: picture }, objects: [{ ...kind, id: "0", x: across ? start : middle, y: across ? middle : start }] };
  const add = (x: number, y: number) => {
    const end = openEnds(town, catalog, kind).at(-1);
    const row = end ? rowFrom(town, catalog, kind, end, { x: end.x + x, y: end.y + y }) : [];
    town = { ...town, objects: [...town.objects, ...row.map((piece, index) => ({ ...piece, id: `${town.objects.length + index}` }))] };
  };
  add(across ? tiles * 2 : 0, across ? 0 : tiles * 2);
  add(across ? 0 : tiles, across ? tiles : 0);
  return town;
};

interface JoiningPreviewProps {
  catalog: Catalog;
  /** The picture with the size being tried. */
  picture: Asset;
  /** The width and height of the box, in pixels. */
  width: number;
  height: number;
}

/**
 * Shows whether the pieces of a fence meet, while its size is being chosen. It is
 * drawn by the real map, so what fits here fits in the town.
 */
export default function JoiningPreview({ catalog, picture, width, height }: JoiningPreviewProps) {
  const town = useMemo(() => sampleTown(catalog, picture), [catalog, picture]);
  const box = mapBox(town);
  // Four pieces are this wide on the map; never show them larger than in the town.
  const pieces = Math.max(picture.cols ?? 1, picture.rows ?? 1) * 32 * 4 + 40;
  const scale = Math.min(1, width / pieces, height * 1.6 / pieces) / 0.97;

  return (
    <div aria-hidden="true" style={{ position: "relative", width: "100%", maxWidth: width, height, overflow: "hidden", pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: "50%", left: "50%", width: box.width * scale, height: box.height * scale, transform: "translate(-50%, -50%)" }}>
        <TownMap town={town} catalog={catalog} className="town-map--fill" />
      </div>
    </div>
  );
}