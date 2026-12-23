import { TbEye, TbEyeOff } from "react-icons/tb";

import { LAYERS } from "../../engine/contract/bundle";
import { townStyles } from "../../utils/styles";

import LayerIcon from "./LayerIcon";
import MapSettings from "./MapSettings";

import type { Builder } from "../../hooks/useBuilder";

const { eye, layerRow, square } = townStyles;
const stackButton =
  "flex h-15.5 w-full cursor-pointer flex-col items-center justify-center gap-0.5 border-diwa-dark-blue font-helvetica text-xs font-bold not-last:border-b-2 aria-pressed:bg-diwa-gold minimal:h-14 minimal:rounded-xl minimal:not-last:border-b-0 minimal:aria-pressed:bg-diwa-dark-blue minimal:aria-pressed:text-white";

export function LayerStack({ builder }: { builder: Builder }) {
  const { layer, hidden, work } = builder;

  return (
    <div
      role="group"
      aria-label="Layer to work on"
      className="brutal absolute top-37.5 right-3.5 z-22 w-14.5 overflow-hidden rounded-2xl bg-white minimal:flex minimal:w-16 minimal:flex-col minimal:gap-0.5 minimal:p-1"
    >
      {LAYERS.map(({ level, name }) => (
        <button key={level} type="button" aria-pressed={layer === level} onClick={() => work(level)} className={stackButton}>
          <LayerIcon level={level} active={layer === level} className="w-8" />
          <span className={hidden[level] ? "opacity-75" : ""}>{name}</span>
        </button>
      ))}
    </div>
  )
}

export function LayerRows({ builder }: { builder: Builder }) {
  const { town, layer, hidden, work, toggleLayer } = builder;
  const { cols, rows, objects } = town;

  const contentsOf = (level: number) => {
    if (hidden[level]) return "Hidden";
    if (level === 1) return `${cols * rows} tiles`;
    const count = objects.filter((item) => item.layer === level).length;
    return `${count} ${count === 1 ? "item" : "items"}`;
  };

  return (
    <div className="flex flex-col gap-1.5">
      {LAYERS.map(({ level, name }) => (
        <div key={level} className="flex items-center gap-1.5">
          <button type="button" aria-pressed={layer === level} onClick={() => work(level)} className={layerRow}>
            <LayerIcon level={level} active={layer === level} />
            <span className={hidden[level] ? "opacity-75" : ""}>
              <b className="block font-helvetica leading-tight">
                {level} {name}
              </b>
              <span className="block text-xs">{contentsOf(level)}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => toggleLayer(level)}
            aria-label={`${hidden[level] ? "Show" : "Hide"} layer ${level}`}
            className={eye}
          >
            {hidden[level] ? <TbEyeOff size={22} /> : <TbEye size={22} />}
          </button>
        </div>
      ))}
    </div>
  )
}

export default function LayersBoard({ builder }: { builder: Builder }) {
  return (
    <aside
      aria-label="Town checklist"
      className="brutal brutal-offset-6 absolute top-26.5 left-6.5 z-20 w-69 rounded-2xl bg-wood p-2.5 pt-8"
    >
      <span
        aria-hidden="true"
        className="absolute top-2 left-1/2 z-2 grid h-9 w-30 -translate-x-1/2 place-items-center rounded-t-2xl rounded-b-md border-2 border-diwa-dark-blue bg-diwa-light-gray"
      >
        <span className="size-3 rounded-full border-2 border-diwa-dark-blue bg-wood" />
      </span>
      <div className="max-h-[calc(100dvh-28rem)] overflow-y-auto rounded-lg border-2 border-diwa-dark-blue bg-white px-3 pt-5 pb-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <h2 className="font-helvetica text-xl font-bold">Layers</h2>
          <button
            type="button"
            onClick={() => builder.setGuiding(true)}
            aria-label="How layers work"
            className={`${square} rounded-full! font-helvetica font-bold md:size-7.5`}
          >
            ?
          </button>
        </div>
        <div className="mb-1">
          <LayerRows builder={builder} />
        </div>
        <MapSettings builder={builder} headings />
      </div>
    </aside>
  )
}