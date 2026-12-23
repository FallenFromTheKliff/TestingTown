import type { Placement, Town } from "../contract/bundle";
import { isBuilding, isVillager, type Catalog } from "../grid/catalog";
import { spriteBox } from "./projection";

const looks = {
  picked: "sprite-outline-diwa-gold minimal:sprite-outline-diwa-cyan",
  blocked: "opacity-75 sprite-outline-diwa-magenta",
  faded: "opacity-35",
  ghost: "opacity-70",
  plain: ""
};
const hover =
  "hover:sprite-outline-diwa-gold focus-visible:sprite-outline-diwa-gold minimal:hover:sprite-outline-diwa-cyan minimal:focus-visible:sprite-outline-diwa-cyan";

interface SpriteProps {
  object: Placement;
  catalog: Catalog;
  custom?: Town["custom"];
  depth?: number;
  look?: keyof typeof looks;
  active?: boolean;
  onChoose?: (id: string) => void;
}

export default function Sprite({ object, catalog, custom, depth, look = "plain", active = false, onChoose }: SpriteProps) {
  const { id, asset, flip } = object;
  const { name, src, left, bottom, width, height } = spriteBox(catalog, object, custom);
  const button = active && onChoose && isVillager(catalog, asset);

  return (
    <g
      data-id={look === "ghost" ? undefined : id}
      data-depth={depth}
      role={button ? "button" : undefined}
      tabIndex={button ? 0 : undefined}
      aria-label={button ? name : undefined}
      onKeyDown={button ? (e) => e.key === "Enter" && onChoose(id) : undefined}
      className={`outline-none plain:focus-visible:outline-4 plain:focus-visible:outline-diwa-gold plain:minimal:focus-visible:outline-diwa-cyan ${looks[look]} ${active ? "cursor-pointer" : "pointer-events-none"} ${active && look === "plain" ? hover : ""}`}
    >
      <image
        href={src}
        x={left - width / 2}
        y={bottom - height}
        width={width}
        height={height}
        transform={flip ? `translate(${left * 2} 0) scale(-1 1)` : undefined}
        className={isBuilding(catalog, asset) ? "[clip-path:polygon(50%_0,88%_13%,96%_28%,96%_82%,50%_100%,4%_82%,4%_28%,12%_13%)]" : ""}
      />
    </g>
  )
}