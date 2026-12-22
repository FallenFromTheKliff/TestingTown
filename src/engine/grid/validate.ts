import { MAX_NUDGE, MAX_SIZE, MIN_SIZE, SCHEMA_VERSION, type Layout, type Town } from "../contract/bundle.ts";
import { assetOf, isKnown, type Catalog } from "./catalog.ts";
import { blockedBy } from "./edits.ts";

/**
 * The first thing wrong with a layout, or "" when it can be used.
 *
 * TownService::check_layout in Laravel makes the same decisions. Both are run on
 * Backend/my-project/tests/fixtures/town-layouts.json, so add a case there when
 * a rule changes. The wording may differ; accepting or refusing may not.
 */
export const layoutProblem = (layout: Layout & Pick<Town, "custom">, catalog: Catalog): string => {
  const { cols, rows, tiles, objects, custom } = layout;
  if (![cols, rows].every((size) => Number.isInteger(size) && size >= MIN_SIZE && size <= MAX_SIZE)) return `A map must be ${MIN_SIZE} to ${MAX_SIZE} tiles on each side`;
  if (!tiles || typeof tiles !== "object" || !Array.isArray(objects)) return "A layout needs tiles and a list of objects";
  for (const code of new Set(Object.values(tiles))) {
    if (typeof code !== "string" || !isKnown(catalog, code, custom) || assetOf(catalog, code, custom).layer !== 1) return `Unknown ground picture: ${String(code)}`;
  }
  const town: Town = { ...layout, version: SCHEMA_VERSION };
  const ids = new Set<string>();
  for (const object of objects) {
    const { id, asset, x, y, layer, dx = 0, dy = 0, flip = false } = object ?? {};
    if (typeof id !== "string" || !id || typeof asset !== "string" || !Number.isInteger(x) || !Number.isInteger(y) || ![2, 3].includes(layer)) return "Each object needs an id, an asset code, whole-number x and y, and layer 2 or 3";
    if (typeof flip !== "boolean" || ![dx, dy].every((shift) => Number.isInteger(shift) && Math.abs(shift) <= MAX_NUDGE)) return `${id} has a nudge or flip that is not allowed`;
    if (ids.has(id)) return `Two objects share the id ${id}`;
    ids.add(id);
    if (!isKnown(catalog, asset, custom)) return `Unknown asset, building or NPC: ${asset}`;
    const reason = blockedBy(town, catalog, object);
    if (reason) return `${id}: ${reason}`;
  }
  return "";
};

/**
 * Read a backup file. Returns null for anything that is not a usable town.
 * Added pictures must hold their own image data, so a backup can never make the
 * page load a picture from another website.
 */
export const validateTown = (text: string, catalog: Catalog): Town | null => {
  try {
    const town: Town = JSON.parse(text);
    if (town.version !== SCHEMA_VERSION) return null;
    const pictures = Object.entries(town.custom ?? {}).every(([code, { src }]) => isKnown(catalog, code) ? !src : src?.startsWith("data:image/"));
    return pictures && !layoutProblem(town, catalog) ? town : null;
  } catch {
    return null;
  }
};