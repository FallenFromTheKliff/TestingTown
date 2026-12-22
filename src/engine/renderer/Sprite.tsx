import { memo } from "react";

import type { Placement, Town } from "../contract/bundle.ts";
import { footprintOf, isPerson, opensFor, type Catalog } from "../grid/catalog.ts";
import { boxAt } from "./projection.ts";

interface SpriteProps {
  object: Placement;
  catalog: Catalog;
  custom?: Town["custom"];
  depth?: number;
  /** Set for people the NPC system moves; it finds them by this mark. */
  walker?: boolean;
  look?: "picked" | "blocked" | "faded" | "ghost";
  /** False when the pointer should pass through to whatever is behind. */
  active?: boolean;
  /** Called with the id when a person is chosen with the keyboard. */
  onChoose?: (id: string) => void;
}

/** One picture standing on the map. Every sprite carries its id so a click can be traced to it. */
export default memo(function Sprite({ object, catalog, custom, depth, walker = false, look, active = true, onChoose }: SpriteProps) {
  const { id, asset, flip } = object;
  const size = footprintOf(catalog, object, custom);
  const { left, bottom, width, height } = boxAt(object, size);
  const person = walker || isPerson(catalog, asset);
  const button = person && active && onChoose;

  return (
    <g
      data-id={look === "ghost" ? undefined : id}
      data-walker={walker ? id : undefined}
      data-depth={depth}
      transform={person ? `translate(${left} ${bottom})` : undefined}
      role={button ? "button" : undefined}
      tabIndex={button ? 0 : undefined}
      aria-label={button ? size.name : undefined}
      onKeyDown={button ? (e) => { if (e.key === "Enter") onChoose(id); } : undefined}
      className={`town-sprite ${look ? `town-sprite--${look}` : ""} ${active ? "town-sprite--active" : ""}`}
    >
      <image href={size.src} x={person ? -width / 2 : left - width / 2} y={person ? -height : bottom - height} width={width} height={height} transform={flip ? person ? "scale(-1 1)" : `translate(${left * 2} 0) scale(-1 1)` : undefined} className={opensFor(catalog, asset) ? "town-building" : undefined} />
    </g>
  );
});