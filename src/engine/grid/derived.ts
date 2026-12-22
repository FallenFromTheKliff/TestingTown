import type { Placement, Town } from "../contract/bundle.ts";
import { assetOf, type Catalog } from "./catalog.ts";
import { walkGrid } from "./walking.ts";

export interface Derived { grid: Set<string>; walkers: Placement[] }

const cache = new WeakMap<Town, WeakMap<Catalog, Derived>>();

const isCharacter = ({ custom }: Town, catalog: Catalog, { asset }: Placement) => {
  const { category, cols, rows } = assetOf(catalog, asset, custom);
  return category === "characters" && cols * rows === 1;
};

/**
 * Everything worked out from the map that is too slow to repeat on every redraw.
 * It is computed once per town and reused until the town itself is replaced. The
 * browser forgets it together with the old town.
 */
export const derivedOf = (town: Town, catalog: Catalog): Derived => {
  const known = cache.get(town)?.get(catalog);
  if (known) return known;
  const characters = town.objects.filter((object) => isCharacter(town, catalog, object));
  const grid = walkGrid({ ...town, objects: town.objects.filter((object) => !characters.includes(object)) }, catalog);
  const derived = { grid, walkers: characters.filter(({ x, y }) => grid.has(`${x},${y}`)) };
  const perCatalog = cache.get(town) ?? new WeakMap<Catalog, Derived>();
  perCatalog.set(catalog, derived);
  cache.set(town, perCatalog);
  return derived;
};