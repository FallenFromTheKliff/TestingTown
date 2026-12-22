import type { Placement, Town } from "../contract/bundle.ts";
import { footprintOf, type Catalog } from "../grid/catalog.ts";

/** How near a thing is to the viewer. Nearer things are drawn later, over the ones behind. */
export const depthOf = (catalog: Catalog, object: Placement, custom?: Town["custom"]) => {
  const size = footprintOf(catalog, object, custom);
  return object.x + object.y + (size.cols + size.rows) / 2 + object.layer / 10;
};

export const byDepth = (catalog: Catalog, objects: Placement[], custom?: Town["custom"]) => objects.map((object) => ({ object, depth: depthOf(catalog, object, custom) })).toSorted((a, b) => a.depth - b.depth);