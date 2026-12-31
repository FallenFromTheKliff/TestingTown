import { TbCheck, TbSelectAll, TbTrash, TbX } from "react-icons/tb";

import { catalogOf } from "../../data/townData";
import { assetOf } from "../../engine/grid/catalog";
import { townStyles } from "../../utils/styles";

import type { Theme } from "../../engine/contract/bundle";
import type { Builder } from "../../hooks/useBuilder";

const { pill, assetCard } = townStyles;

export function MarkButton({ builder }: { builder: Builder }) {
  if (builder.layer === 1) return null;

  return (
    <button type="button" onClick={builder.startMarking} aria-label="Select many" className={`${pill} bg-white max-md:px-2.5! minimal:bg-diwa-dark-blue/5`}>
      <TbSelectAll size={20} />
      <span className="max-[52rem]:hidden minimal:md:inline">SELECT MANY</span>
    </button>
  )
}

export function MarkTools({ builder }: { builder: Builder }) {
  const { marked, markLayer, remove, cancel } = builder;
  const count = marked?.size ?? 0;

  return (
    <div className="flex min-w-0 flex-1 items-center justify-end gap-3 max-md:mb-1.5 max-md:gap-2">
      <p role="status" className="flex-1 font-helvetica font-bold whitespace-nowrap md:hidden">{count} selected</p>
      <button type="button" onClick={markLayer} className={`${pill} bg-white minimal:bg-diwa-dark-blue/5`}>
        <TbSelectAll size={20} className="max-md:hidden" />
        ALL
      </button>
      <button
        type="button"
        disabled={!count}
        onClick={remove}
        aria-label={`Delete ${count} selected`}
        className={`${pill} ${count ? "bg-diwa-magenta text-white" : "cursor-default! bg-diwa-light-gray"}`}
      >
        <TbTrash size={20} />
        <span className="max-md:hidden">DELETE {count}</span>
      </button>
      <button type="button" onClick={cancel} aria-label="Done" className={`${pill} bg-diwa-orange`}>
        <TbCheck size={20} />
        <span className="max-md:hidden">DONE</span>
      </button>
    </div>
  )
}

interface MarkedItemsProps {
  builder: Builder;
  theme: Theme;
  cardStyle: string;
}

export default function MarkedItems({ builder, theme, cardStyle }: MarkedItemsProps) {
  const { town, marked, select } = builder;
  const items = town.objects.filter(({ id }) => marked?.has(id));

  if (!items.length) return <p className="flex-1 py-10 max-md:px-3.5 minimal:md:px-5">Nothing selected yet. Pick items on the map, or press ALL for the whole layer.</p>;

  return (
    <div
      onWheel={(e) => {
        e.currentTarget.scrollLeft += e.deltaY;
      }}
      className={cardStyle}
    >
      {items.map(({ id, asset, x, y }) => {
        const { name, src } = assetOf(catalogOf(theme), asset, town.custom);
        return (
          <button key={id} type="button" onClick={() => select(id)} aria-label={`Unselect ${name}`} className={`${assetCard} relative`}>
            <TbX size={18} className="absolute top-1 right-1" />
            <img src={src} alt="" draggable="false" className="size-19 object-contain" />
            <b className="w-full truncate font-helvetica text-xs">{name.replace("Diwa ", "")}</b>
            <span className="text-xs">column {x + 1}, row {y + 1}</span>
          </button>
        )
      })}
    </div>
  )
}