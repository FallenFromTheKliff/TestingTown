import { BUILDER_ASSETS, catalogOf, tilesText } from "../../data/townData";
import { assetOf } from "../../engine/grid/catalog";
import { tileOf } from "../../engine/renderer/groundArt";
import { pressedTone, townStyles } from "../../utils/styles";

import DesignToggle from "./DesignToggle";

import type { Theme } from "../../engine/contract/bundle";
import type { Builder } from "../../hooks/useBuilder";

interface AssetListProps {
  builder: Builder;
  theme: Theme;
  filterStyle: string;
  cardStyle: string;
}

export default function AssetList({ builder, theme, filterStyle, cardStyle }: AssetListProps) {
  const { town, layer, categories, category, setCategory, design, tool, arm } = builder;
  const { custom } = town;
  const catalog = catalogOf(theme);
  const isAdded = (id: string) => id.startsWith("custom-");
  const choices = [...BUILDER_ASSETS, ...Object.keys(custom ?? {}).filter(isAdded)]
    .map((id) => ({ id, ...assetOf(catalog, id, custom) }))
    .filter((item) => (layer === 1) === (item.layer === 1))
    .filter((item) => category === "all" || (category === "custom" ? isAdded(item.id) : item.category === category))
    .filter((item) => layer === 1 || category === "custom" || design === "both" || item.id.startsWith(design))
    .toSorted((a, b) => Number(b.layer === layer) - Number(a.layer === layer));

  return (
    <>
      <div className={filterStyle}>
        <DesignToggle builder={builder} className="flex md:hidden" />
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={category === item}
            onClick={() => setCategory(item)}
            className={`${townStyles.choice} min-h-9.5 shrink-0 rounded-full px-4 capitalize ${pressedTone}`}
          >
            {item}
          </button>
        ))}
      </div>
      <div
        onWheel={(e) => {
          e.currentTarget.scrollLeft += e.deltaY;
        }}
        className={cardStyle}
      >
        {choices.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tool === item.id}
            onClick={() => arm(item.id)}
            className={townStyles.assetCard}
          >
            {item.layer === 1 ? (
              <span className="grid size-19 scale-y-50 place-items-center">
                <img
                  src={tileOf(catalog, item.id, theme, custom)}
                  alt=""
                  draggable="false"
                  className="size-13 rotate-45 border-2 border-diwa-dark-blue object-cover minimal:border-0"
                />
              </span>
            ) : (
              <img src={item.src} alt="" loading="lazy" draggable="false" className="size-19 object-contain" />
            )}
            <b className="w-full truncate font-helvetica text-xs minimal:md:text-balance minimal:md:whitespace-normal">{item.name.replace("Diwa ", "")}</b>
            <span className="text-xs">{tilesText(item)}</span>
          </button>
        ))}
        {!choices.length && (
          <p className="col-span-full py-8 text-sm">
            {category === "custom" ? "Pictures you add will show up here." : "Nothing here yet."}
          </p>
        )}
      </div>
    </>
  )
}