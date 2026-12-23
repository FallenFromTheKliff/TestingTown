import {
  TbAdjustmentsHorizontal,
  TbArrowDown,
  TbArrowLeft,
  TbArrowRight,
  TbArrowUp,
  TbFlipVertical,
  TbMagnet,
  TbX
} from "react-icons/tb";

import { pressedTone, townStyles } from "../../utils/styles";

import type { Builder } from "../../hooks/useBuilder";

const { pill, square } = townStyles;

export const arrows = [
  { way: "up", Icon: TbArrowUp, x: 0, y: -1, place: "col-start-2" },
  { way: "left", Icon: TbArrowLeft, x: -1, y: 0, place: "col-start-1 row-start-2" },
  { way: "down", Icon: TbArrowDown, x: 0, y: 1, place: "row-start-2" },
  { way: "right", Icon: TbArrowRight, x: 1, y: 0, place: "row-start-2" }
];

export function FlipAndSnap({ builder }: { builder: Builder }) {
  const { layer, tool, asset, object, turned, flip, snap, setSnap, canSnap } = builder;
  const canFlip = layer > 1 && (object || (tool && !asset));

  return (
    <>
      {canFlip && (
        <button
          type="button"
          aria-pressed={Boolean(object ? object.flip : turned)}
          aria-label="Flip"
          onClick={flip}
          className={`${pill} ${pressedTone}`}
        >
          <TbFlipVertical size={20} />
          <span className="max-md:hidden">FLIP</span>
        </button>
      )}
      {canSnap && (
        <button
          type="button"
          aria-pressed={snap}
          aria-label="Snap"
          onClick={() => setSnap(!snap)}
          className={`${pill} ${pressedTone}`}
        >
          <TbMagnet size={20} />
          <span className="max-md:hidden">SNAP {snap ? "ON" : "OFF"}</span>
        </button>
      )}
    </>
  )
}

interface PlacingToolsProps {
  builder: Builder;
  view?: "row" | "box" | "title";
}

export default function PlacingTools({ builder, view = "row" }: PlacingToolsProps) {
  const { layer, armed, cancel, nudge, canDetail, openDetails, canSnap, snap } = builder;
  const boxed = view === "box";
  const canNudge = layer > 1 && !(canSnap && snap);
  const hiddenOnPhones = view === "row" ? "max-md:hidden" : "";

  const name = `${layer === 1 ? "Painting" : "Placing"} ${armed?.name}`;
  const nudgeArrows = arrows.map(({ way, Icon, x, y }) => (
    <button key={way} type="button" onClick={() => nudge(x, y)} aria-label={`Nudge ${way} by 1px`} className={square}>
      <Icon size={18} />
    </button>
  ));
  const details = canDetail && (
    <button
      type="button"
      onClick={openDetails}
      aria-label="Asset details"
      className={boxed ? square : `${pill} bg-white ${hiddenOnPhones}`}
    >
      <TbAdjustmentsHorizontal size={boxed ? 18 : 20} />
      {view === "row" && "DETAILS"}
    </button>
  );
  const stop = (
    <button type="button" onClick={cancel} className={`${pill} bg-diwa-orange ${hiddenOnPhones}`}>
      {view !== "title" && <TbX size={boxed ? 18 : 20} />}
      STOP
    </button>
  );

  if (view === "title")
    return (
      <div className="mb-1.5 flex min-w-0 flex-1 items-center gap-2.5">
        <p className="min-w-0 flex-1 truncate font-helvetica font-bold">{name}</p>
        {details}
        {stop}
      </div>
    )

  if (boxed)
    return (
      <div className="flex flex-col gap-2.5 rounded-xl bg-diwa-cyan/10 p-3">
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate font-helvetica text-sm font-bold">{name}</p>
          {details}
          {stop}
        </div>
        {layer > 1 && (
          <div className="flex gap-2 *:flex-1">
            <FlipAndSnap builder={builder} />
          </div>
        )}
        {canNudge && (
          <div className="flex items-center gap-1.5 text-sm">
            <span className="flex-1">Nudge by 1px</span>
            {nudgeArrows}
          </div>
        )}
      </div>
    )

  return (
    <>
      {canNudge && (
        <>
          <span className="text-sm whitespace-nowrap max-md:hidden">Nudge by 1px</span>
          <span className="flex gap-1.5 max-md:order-1 max-md:ml-auto">{nudgeArrows}</span>
        </>
      )}
      <FlipAndSnap builder={builder} />
      {details}
      {stop}
    </>
  )
}