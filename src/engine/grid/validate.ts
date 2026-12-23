import { MAX_NUDGE, MAX_SIZE, MIN_SIZE, TOWN_VERSION, type Town } from "../contract/bundle";
import { assetOf, isKnown, type Catalog } from "./catalog";
import { settleFences, tileProblem } from "./edits";

export const validateTown = (text: string, catalog: Catalog): Town | null => {
  try {
    const town = settleFences(JSON.parse(text), catalog);
    const { version, cols, rows, tiles, objects, custom = {} } = town;
    const sized = [cols, rows].every((size) => Number.isInteger(size) && size >= MIN_SIZE && size <= MAX_SIZE);
    const pictures = Object.entries(custom).every(([code, { src }]) =>
      isKnown(catalog, code) ? !src : src?.startsWith("data:image/")
    );
    const painted =
      Boolean(tiles) &&
      [...new Set(Object.values(tiles))].every((code) => isKnown(catalog, code, custom) && assetOf(catalog, code, custom).layer === 1);
    const unique = new Set(objects.map(({ id }) => id)).size === objects.length;
    const placed = objects.every((object) => {
      const { id, asset, x, y, layer, dx = 0, dy = 0, flip = false } = object;
      const nudged = [dx, dy].every((shift) => Number.isInteger(shift) && Math.abs(shift) <= MAX_NUDGE) && typeof flip === "boolean";
      return (
        id &&
        typeof id === "string" &&
        [x, y].every(Number.isInteger) &&
        [2, 3].includes(layer) &&
        nudged &&
        isKnown(catalog, asset, custom) &&
        !tileProblem(town, catalog, object)
      )
    });
    return version === TOWN_VERSION && sized && pictures && painted && unique && placed ? town : null;
  } catch {
    return null;
  }
};