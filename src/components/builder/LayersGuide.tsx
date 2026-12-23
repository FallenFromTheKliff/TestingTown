import { TbX } from "react-icons/tb";

import { catalogOf } from "../../data/townData";
import TownMap from "../../engine/renderer/TownMap";
import { townStyles } from "../../utils/styles";

import LayerIcon from "./LayerIcon";

import type { Theme, Town } from "../../engine/contract/bundle";

const layers: { level: number; name: string; text: string; offset: string; hidden: Record<number, boolean> }[] = [
  {
    level: 3,
    name: "Top",
    text: "Decoration like trees, benches, flower beds and lamps.",
    offset: "top-0",
    hidden: { 1: true, 2: true }
  },
  { level: 2, name: "Objects", text: "Buildings that stand on the ground.", offset: "top-28", hidden: { 1: true, 3: true } },
  {
    level: 1,
    name: "Ground",
    text: "Grass, sidewalk and road. Every tile always has one.",
    offset: "top-56",
    hidden: { 2: true, 3: true }
  }
];

interface LayersGuideProps {
  town: Town;
  theme: Theme;
  onClose: () => void;
}

export default function LayersGuide({ town, theme, onClose }: LayersGuideProps) {
  return (
    <dialog
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal();
      }}
      aria-label="How layers work"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={`${townStyles.dialog} max-w-180`}
    >
      <button type="button" onClick={onClose} aria-label="Close" className={`${townStyles.close} absolute top-2 right-2`}>
        <TbX size={22} />
      </button>
      <h2 className="font-helvetica text-2xl font-bold">How layers work</h2>
      <div className="mt-3.5 flex items-center gap-7 max-md:flex-col">
        <div aria-hidden="true" className="pointer-events-none relative h-96 w-75 shrink-0">
          {layers.toReversed().map(({ level, offset, hidden }) => (
            <TownMap
              key={level}
              town={town}
              catalog={catalogOf(theme)}
              theme={theme}
              hidden={hidden}
              className={`inset-x-0 h-40 [--map-width:100cqw] ${offset}`}
            />
          ))}
        </div>
        <ul className="flex flex-col gap-4">
          {layers.map(({ level, name, text }) => (
            <li key={level} className="flex gap-3">
              <LayerIcon level={level} className="h-8 w-9.5" />
              <span>
                <b className="block font-helvetica">
                  {level} {name}
                </b>
                <span className="block text-sm">{text}</span>
              </span>
            </li>
          ))}
          <li className="border-t-2 border-dashed border-diwa-dark-blue/35 pt-3.5 text-sm minimal:border-t minimal:border-solid minimal:border-diwa-dark-blue/10">
            Two items can share a tile only when they are on different layers.
          </li>
        </ul>
      </div>
      <button type="button" onClick={onClose} className={`${townStyles.pill} mt-4.5 ml-auto bg-diwa-orange`}>
        GOT IT
      </button>
    </dialog>
  )
}