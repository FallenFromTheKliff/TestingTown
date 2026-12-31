import { TbArrowBackUp, TbArrowForwardUp, TbArrowRight, TbDeviceFloppy } from "react-icons/tb";

import { kindOf } from "../../engine/grid/catalog";
import { useSettings } from "../../settings/performance";
import { townStyles } from "../../utils/styles";

import type { Builder } from "../../hooks/useBuilder";

const { pill } = townStyles;
const isTouch = window.matchMedia("(pointer: coarse)").matches;
const act = isTouch ? "Tap" : "Click";
const tipPlace =
  "absolute top-19 right-4.5 left-3.5 z-24 md:top-26 md:right-auto md:left-2/3 md:w-max md:max-w-80 md:-translate-x-1/2 xl:top-7.5 xl:left-1/2 xl:max-w-125 minimal:md:top-20 minimal:md:left-[calc(50%-12rem)] minimal:xl:top-5.5";

const tipFor = ({ town, layer, tool, armed, asset, object, canSnap, snap, marked }: Builder) => {
  if (marked) return `${act} items to select them, then delete them together`;
  if (object && asset) return `Drag ${asset.name} to move it, or use the arrows`;
  if (armed?.layer === 1) return `${act} tiles to paint ${armed.name.toLowerCase()}`;
  if (armed) {
    const hasPlus = tool && canSnap && snap && town.objects.some((item) => kindOf(item.asset) === kindOf(tool) && item.layer === layer);
    return hasPlus
      ? `${act} beside a plus sign to join, or drag from it to draw a row`
      : `${act} a free tile to place ${armed.name}${isTouch ? ", or hold to see it first" : ""}`;
  }
  if (layer === 1) return "Pick a ground tile below, then paint the map";
  return `Pick something to add to Layer\u00A0${layer}, or ${act.toLowerCase()} an item to edit it`;
};

export default function BuilderHeader({ builder }: { builder: Builder }) {
  const { tips } = useSettings();
  const { canUndo, canRedo, undo, redo, status, save, leave, alert } = builder;
  const steps = [
    { label: "Undo", Icon: TbArrowBackUp, can: canUndo, onPress: undo },
    { label: "Redo", Icon: TbArrowForwardUp, can: canRedo, onPress: redo }
  ];

  return (
    <>
      <header className="absolute inset-x-3.5 top-3.5 z-30 flex items-center gap-2.5 md:inset-x-6.5 md:top-2 md:gap-3.5 minimal:md:top-5 minimal:md:right-104">
        {steps.map(({ label, Icon, can, onPress }) => (
          <button
            key={label}
            type="button"
            disabled={!can}
            onClick={onPress}
            aria-label={label}
            className={`${pill} bg-white disabled:cursor-default disabled:bg-diwa-light-gray`}
          >
            <Icon size={20} />
            <span className="max-xl:hidden">{label.toUpperCase()}</span>
          </button>
        ))}
        <span
          role="status"
          className="flex-1 text-right text-sm text-white max-md:text-center max-md:text-xs md:max-xl:invisible minimal:md:invisible"
        >
          {status}
          {status === "Saved" && <span className="max-md:hidden"> on this device</span>}
        </span>
        <button type="button" onClick={save} aria-label="Save town" className={`${pill} bg-white minimal:md:hidden`}>
          <TbDeviceFloppy size={20} />
          <span className="max-md:hidden">SAVE</span>
        </button>
        <button type="button" onClick={leave} className={`${pill} bg-diwa-orange max-md:px-4 minimal:md:hidden`}>
          <TbArrowRight size={20} className="max-md:hidden" />
          VIEW TOWN
        </button>
      </header>
      {(alert || tips) && (
        <p role="status" className={`taped-note max-md:text-sm ${tipPlace} ${alert ? "bg-diwa-magenta text-white" : "bg-white"}`}>
          {alert || tipFor(builder)}
        </p>
      )}
    </>
  )
}