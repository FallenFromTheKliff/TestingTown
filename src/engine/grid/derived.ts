import type { Placement, Town } from "../contract/bundle.ts";
import type { Catalog } from "./catalog.ts";
import { spawnWalkers, walkGrid } from "./walking.ts";

export interface Derived { grid: Set<string>; walkers: Placement[] }

const cache = new WeakMap<Town, WeakMap<Catalog, Derived>>();

/**
 * Everything worked out from the map that is too slow to repeat on every redraw.
 * It is computed once per town and reused until the town itself is replaced. The
 * browser forgets it together with the old town.
 */
export const derivedOf = (town: Town, catalog: Catalog): Derived => {
  const known = cache.get(town)?.get(catalog);
  if (known) return known;
  const grid = walkGrid(town, catalog);
  const derived = { grid, walkers: spawnWalkers(town, catalog, grid) };
  const perCatalog = cache.get(town) ?? new WeakMap<Catalog, Derived>();
  perCatalog.set(catalog, derived);
  cache.set(town, perCatalog);
  return derived;
};