import type { Asset, Theme, Town } from "../contract/bundle";
import type { Catalog } from "../grid/catalog";
import { jointsOf, rowFrom } from "../grid/joining";
import { mapBox } from "./projection";
import TownMap from "./TownMap";

const CODE = "joining-preview";
const WIDTH = 400;
const HEIGHT = 170;

const sampleTown = (catalog: Catalog, picture: Asset) => {
  const { cols = 1, rows = 1, layer } = picture;
  const tiles = Math.max(cols, rows);
  const across = cols > 1;
  const size = tiles * 3 + 4;
  const [middle, start] = [Math.floor(size / 2), Math.floor(size / 2 - tiles * 1.5)];
  const kind = { asset: CODE, layer };
  const grass = Object.fromEntries(
    Array.from({ length: size * size }, (_, index) => [`${index % size},${Math.floor(index / size)}`, "grass"])
  );
  const first: Town = {
    version: 0,
    cols: size,
    rows: size,
    tiles: grass,
    custom: { [CODE]: picture },
    objects: [{ ...kind, id: "0", x: across ? start : middle, y: across ? middle : start }]
  };
  const steps = across
    ? [
        [tiles * 2, 0],
        [0, tiles]
      ]
    : [
        [0, tiles * 2],
        [tiles, 0]
      ];
  return steps.reduce((town, [x, y]) => {
    const end = jointsOf(town, catalog, kind).findLast(({ open }) => open);
    const row = end ? rowFrom(town, catalog, kind, end, { x: end.x + x, y: end.y + y }) : [];
    return { ...town, objects: [...town.objects, ...row.map((piece, index) => ({ ...piece, id: `${town.objects.length + index}` }))] };
  }, first);
};

interface JoiningPreviewProps {
  catalog: Catalog;
  picture: Asset;
  theme: Theme;
}

export default function JoiningPreview({ catalog, picture, theme }: JoiningPreviewProps) {
  const town = sampleTown(catalog, picture);
  const { width, height } = mapBox(town);
  const pieces = Math.max(picture.cols ?? 1, picture.rows ?? 1) * 128 + 40;
  const scale = Math.min(1, WIDTH / pieces, (HEIGHT * 1.6) / pieces) / 0.97;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative h-42.5 overflow-hidden rounded-xl border-2 border-diwa-dark-blue bg-diwa-blue minimal:border-0"
    >
      <div style={{ width: width * scale, height: height * scale }} className="absolute top-1/2 left-1/2 -translate-1/2">
        <TownMap town={town} catalog={catalog} theme={theme} className="inset-0 [--map-width:98cqw]" />
      </div>
    </div>
  )
}