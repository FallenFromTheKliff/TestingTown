import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { MotionProps } from "motion/react";
import * as m from "motion/react-m";
import { TbPlus } from "react-icons/tb";

import type { Placement, Theme, Town } from "../contract/bundle";
import { isBuilding, isVillager, spotOf, type Catalog } from "../grid/catalog";
import { blockedBy } from "../grid/edits";
import type { Piece } from "../grid/joining";
import type { Camera } from "../input/camera";
import usePointer from "../input/usePointer";
import { anchorOnMap, byDepth, gridLines, mapBox, outline, spriteBox, toScreen } from "./projection";
import Sprite from "./Sprite";
import TownGround from "./TownGround";

const none: Record<number, boolean> = {};
const focusTone = "fill-diwa-gold/50 stroke-diwa-gold minimal:fill-diwa-cyan/30 minimal:stroke-diwa-cyan";
const visitorSize = { width: 84, height: 84, cols: 1, rows: 1, base: 10 };

interface TownMapProps {
  town: Town;
  catalog: Catalog;
  theme: Theme;
  camera?: Camera;
  frame?: RefObject<HTMLDivElement | null>;
  className?: string;
  layer?: number;
  hidden?: Record<number, boolean>;
  armed?: boolean;
  selected?: string | null;
  marked?: ReadonlySet<string>;
  spotlight?: boolean;
  ghost?: Omit<Piece, "x" | "y"> | null;
  snap?: boolean;
  visitor?: { x: number; y: number; src: string } | null;
  showGrid?: boolean;
  groundIn?: MotionProps;
  objectsIn?: MotionProps;
  onObject?: (id: string) => void;
  onTile?: (x: number, y: number) => void;
  onJoin?: (pieces: Piece[]) => void;
  onMove?: (id: string, to: Partial<Piece>) => void;
  onBlocked?: (message: string) => void;
  onCancel?: () => void;
  labels?: ReactNode;
  children?: ReactNode;
}

export default function TownMap({
  town,
  catalog,
  theme,
  camera,
  frame,
  className = "",
  layer = 0,
  hidden = none,
  armed = false,
  selected,
  marked,
  spotlight = false,
  ghost,
  snap,
  visitor,
  showGrid = false,
  groundIn,
  objectsIn,
  onObject,
  onTile,
  onJoin,
  onMove,
  onBlocked,
  onCancel,
  labels,
  children
}: TownMapProps) {
  const svg = useRef<SVGSVGElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const popups = useRef<HTMLDivElement>(null);
  const { tiles, cols, rows, custom, objects } = town;
  const box = mapBox({ cols, rows });
  const { held, joints, previews, handlers } = usePointer({
    svg,
    town,
    catalog,
    camera,
    ghost,
    snap,
    selected,
    onObject,
    onTile,
    onJoin,
    onMove,
    onBlocked,
    onCancel
  });

  useEffect(() => {
    camera?.attach(map.current, tags.current, popups.current);
    return () => camera?.attach(null);
  }, [camera]);

  const ghosts = previews.map((piece, index) => ({ ...piece, id: ` ghost ${index}` }));
  const shown = objects.filter((object) => !hidden[object.layer]).map((object) => (held?.id === object.id ? held : object));
  const scene = byDepth(catalog, [...shown, ...ghosts.filter((piece) => piece.layer > 1)], custom);
  const focus = held ?? ghosts[0] ?? (layer ? objects.find(({ id }) => id === selected) : undefined);
  const focusSpot = focus && spotOf(catalog, focus, custom);
  const focusBlocked = focus && blockedBy(town, catalog, focus);
  const tileOf = (object: Placement) => {
    const { x, y, cols: wide, rows: deep } = spotOf(catalog, object, custom);
    return outline(x, y, wide, deep);
  };
  const markedTiles = marked?.size ? objects.filter(({ id }) => marked.has(id)).map(tileOf).join("") : "";
  const lit = spotlight ? objects.find(({ id }) => id === selected) : undefined;
  const guest =
    visitor && spriteBox(catalog, { asset: "visitor", x: visitor.x, y: visitor.y }, { visitor: { ...visitorSize, src: visitor.src } });

  const lookOf = ({ id, layer: level }: Placement) => {
    if (id.startsWith(" ghost")) return "ghost";
    if (held?.id === id && focusBlocked) return "blocked";
    if (selected === id || held?.id === id || marked?.has(id)) return "picked";
    return layer && level !== layer ? "faded" : "plain";
  };
  const isActive = ({ id, asset, layer: level }: Placement) => {
    if (armed || !onObject || id.startsWith(" ghost")) return false;
    return layer ? level === layer : isVillager(catalog, asset) || isBuilding(catalog, asset);
  };
  const svgProps = {
    viewBox: `${box.x} ${box.y} ${box.width} ${box.height}`,
    style: { width: `calc(${box.width} * var(--zoom) * var(--unit))`, height: `calc(${box.height} * var(--zoom) * var(--unit))` },
    className: "absolute top-1/2 left-1/2 max-w-none -translate-1/2 overflow-visible"
  };

  return (
    <div
      ref={frame}
      style={{ "--unit": `min(var(--map-width) / ${box.width}, 97cqh / ${box.height})` } as CSSProperties}
      className={`@container-size absolute [--zoom:1] ${className}`}
    >
      <div {...handlers} className="absolute inset-0 cursor-grab touch-none select-none [-webkit-touch-callout:none]">
        <div ref={map} className="absolute inset-0 will-change-transform">
          <m.div {...groundIn} className="absolute inset-0">
            <svg ref={svg} {...svgProps}>
              {hidden[1] ? (
                <path
                  d={outline(0, 0, cols, rows)}
                  vectorEffect="non-scaling-stroke"
                  strokeWidth="2"
                  strokeDasharray="8 6"
                  className="fill-current/10 stroke-current/60"
                />
              ) : (
                <TownGround tiles={tiles} cols={cols} rows={rows} custom={custom} catalog={catalog} theme={theme} />
              )}
              {showGrid && (
                <path
                  d={gridLines(cols, rows)}
                  strokeWidth="1.5"
                  className={`fill-none ${hidden[1] ? "stroke-current/35" : "stroke-diwa-dark-blue/45"}`}
                />
              )}
              {ghosts.slice(1).map((piece) => {
                const { x, y, cols: wide, rows: deep } = spotOf(catalog, piece, custom);
                return (
                  <path key={piece.id} d={outline(x, y, wide, deep)} strokeWidth="4" strokeLinejoin="round" className={focusTone} />
                )
              })}
              {marked?.size ? <path d={markedTiles} strokeWidth="4" strokeLinejoin="round" className={focusTone} /> : null}
              {focusSpot && (
                <path
                  d={outline(focusSpot.x, focusSpot.y, focusSpot.cols, focusSpot.rows)}
                  strokeWidth="4"
                  strokeLinejoin="round"
                  className={focusBlocked ? "fill-diwa-magenta/55 stroke-diwa-magenta" : focusTone}
                />
              )}
            </svg>
          </m.div>
          <m.div {...objectsIn} className="absolute inset-0">
            <svg {...svgProps}>
              <g>
                {scene.map(({ object, depth }) => (
                  <Sprite
                    key={object.id}
                    object={object}
                    catalog={catalog}
                    custom={custom}
                    depth={depth}
                    look={lookOf(object)}
                    active={isActive(object)}
                    onChoose={layer ? undefined : onObject}
                  />
                ))}
              </g>
              {lit && (
                <>
                  <rect
                    x={box.x - 4000}
                    y={box.y - 4000}
                    width={box.width + 8000}
                    height={box.height + 8000}
                    className="pointer-events-none fill-black/45 minimal:fill-black/15"
                  />
                  <path
                    d={tileOf(lit)}
                    strokeWidth="4"
                    strokeLinejoin="round"
                    className={`pointer-events-none hidden plain:inline ${focusTone}`}
                  />
                  <Sprite object={lit} catalog={catalog} custom={custom} look="picked" />
                </>
              )}
              {guest && (
                <image
                  key={`${guest.left},${guest.bottom}`}
                  href={guest.src}
                  x={guest.left - guest.width / 2}
                  y={guest.bottom - guest.height}
                  width={guest.width}
                  height={guest.height}
                  className="pointer-events-none animated:animate-arrive"
                />
              )}
            </svg>
          </m.div>
        </div>
        <div ref={tags} className="pointer-events-none absolute inset-0 will-change-transform">
          {joints.map(({ x, y, open }) => {
            const at = toScreen(x, y);
            return (
              <span
                key={`${x},${y}`}
                aria-hidden="true"
                style={anchorOnMap(town, at.x, at.y)}
                className={`absolute grid -translate-1/2 place-items-center rounded-full border-2 border-diwa-dark-blue bg-diwa-gold text-diwa-dark-blue minimal:border-white minimal:bg-diwa-blue minimal:text-white ${open ? "size-6" : "size-3"}`}
              >
                {open && <TbPlus size={14} strokeWidth={4} />}
              </span>
            )
          })}
          {labels}
        </div>
      </div>
      <div ref={popups} className="pointer-events-none absolute inset-0 z-6 max-md:transform-none!">
        {children}
      </div>
    </div>
  )
}