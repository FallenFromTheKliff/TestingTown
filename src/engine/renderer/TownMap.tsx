import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";

import type { Placement, Town } from "../contract/bundle.ts";
import { footprintOf, isPerson, opensFor, type Catalog } from "../grid/catalog.ts";
import { blockedBy } from "../grid/edits.ts";
import type { Camera } from "../input/camera.ts";
import usePointer from "../input/usePointer.ts";
import { byDepth } from "./depth.ts";
import GroundLayer from "./GroundLayer.tsx";
import { boxAt, gridLines, mapBox, outline } from "./projection.ts";
import Sprite from "./Sprite.tsx";

import "./town.css";

const nothingHidden: Record<number, boolean> = {};
const nobody: Placement[] = [];
const plain = (layer: ReactNode) => layer;
/** The size of the visitor's own picture, the same as a townsperson's. */
const visitorSize = { cols: 1, rows: 1, width: 84, height: 84, base: 10 };

interface TownMapProps {
  town: Town;
  catalog: Catalog;
  /** Without a camera the map cannot be moved, as in the layers guide. */
  camera?: Camera;
  stage?: RefObject<HTMLDivElement | null>;
  className?: string;
  /** The layer being edited. 0 means the town is being visited, not edited. */
  layer?: number;
  hidden?: Record<number, boolean>;
  /** True while something is about to be placed, so clicks go to the tile under a thing. */
  armed?: boolean;
  selected?: string | null;
  /** Darken everything except the selected thing. */
  spotlight?: boolean;
  ghost?: Omit<Placement, "id" | "x" | "y"> | null;
  /** People who walk. They are drawn at these places first; the NPC system then moves them. */
  walkers?: Placement[];
  visitor?: { x: number; y: number; src: string } | null;
  grid?: boolean;
  onObject?: (id: string) => void;
  onTile?: (x: number, y: number) => void;
  onMove?: (id: string, x: number, y: number) => void;
  onBlocked?: (message: string) => void;
  onCancel?: () => void;
  /** Wrap the ground or the things, for example in an opening animation. */
  frameGround?: (layer: ReactNode) => ReactNode;
  frameObjects?: (layer: ReactNode) => ReactNode;
  /** Drawn on the map and moving with it. Place each one with anchorOnMap. */
  labels?: ReactNode;
  /** Drawn over the map. Place each one with anchorOverMap to follow the camera. */
  children?: ReactNode;
}

/**
 * Draws a town and reports what the person did to it. It does not decide what a
 * click means; the page or the editor does. Visiting, editing and the layers
 * guide all use this one map.
 *
 * Kept cheap on purpose: panning only moves one element, the ground is separate
 * from everything else, and things are sorted again only when they change.
 */
export default function TownMap({ town, catalog, camera, stage, className = "", layer = 0, hidden = nothingHidden, armed = false, selected, spotlight = false, ghost, walkers = nobody, visitor, grid = false, onObject, onTile, onMove, onBlocked, onCancel, frameGround = plain, frameObjects = plain, labels, children }: TownMapProps) {
  const svg = useRef<SVGSVGElement>(null);
  const mover = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const { cols, rows, custom, objects } = town;
  const box = mapBox({ cols, rows });
  const { held, hover, handlers } = usePointer({ svg, town, catalog, camera, ghost, onObject, onTile, onMove, onBlocked });

  useEffect(() => {
    camera?.attach(mover.current, overlay.current);
    return () => camera?.attach(null, null);
  }, [camera]);

  const preview = useMemo(() => ghost && hover ? { ...ghost, id: "ghost", x: hover[0], y: hover[1] } : null, [ghost, hover]);
  const scene = useMemo(() => {
    const shown = objects.filter((object) => !hidden[object.layer]).map((object) => held?.id === object.id ? held : object);
    return byDepth(catalog, preview && preview.layer > 1 ? [...shown, preview] : shown, custom);
  }, [objects, hidden, held, preview, catalog, custom]);

  const focus = held ?? preview ?? (layer ? objects.find(({ id }) => id === selected) : undefined);
  const focusSize = focus && footprintOf(catalog, focus, custom);
  const focusBlocked = focus && blockedBy(town, catalog, focus);
  const lit = spotlight ? objects.find(({ id }) => id === selected) : undefined;
  const guest = visitor && boxAt(visitor, visitorSize);
  const choose = layer ? undefined : onObject;

  const lookOf = ({ id, layer: level }: Placement) => {
    if (id === "ghost") return "ghost";
    if (held?.id === id && focusBlocked) return "blocked";
    if (selected === id || held?.id === id) return "picked";
    return layer && level !== layer ? "faded" : undefined;
  };
  const isActive = ({ id, asset, layer: level }: Placement) => {
    if (armed || !onObject || id === "ghost") return false;
    return layer ? level === layer : isPerson(catalog, asset) || opensFor(catalog, asset);
  };

  const frame = { viewBox: `${box.x} ${box.y} ${box.width} ${box.height}`, className: "town-svg" };

  return (
    <div ref={stage} className={`town-map ${className}`} style={{ "--map-w": box.width, "--map-h": box.height } as CSSProperties}>
      <div className="town-surface" {...handlers} onContextMenu={(e) => { e.preventDefault(); onCancel?.(); }}>
        <div ref={mover} className="town-stage">
          {frameGround(
            <svg ref={svg} {...frame}>
              {hidden[1] ? <path d={outline(0, 0, cols, rows)} vectorEffect="non-scaling-stroke" strokeWidth="2" strokeDasharray="8 6" className="town-bare" /> : <GroundLayer tiles={town.tiles} cols={cols} rows={rows} custom={custom} catalog={catalog} />}
              {grid && <path d={gridLines(cols, rows)} strokeWidth="1.5" className={hidden[1] ? "town-grid town-grid--bare" : "town-grid"} />}
              {focus && focusSize && <path d={outline(focus.x, focus.y, focusSize.cols, focusSize.rows)} strokeWidth="4" strokeLinejoin="round" className={focusBlocked ? "town-focus town-focus--blocked" : "town-focus"} />}
            </svg>
          )}
          {frameObjects(
            <svg {...frame}>
              <g data-scene>
                {scene.map(({ object, depth }) => <Sprite key={object.id} object={object} catalog={catalog} custom={custom} depth={depth} look={lookOf(object)} active={isActive(object)} onChoose={choose} />)}
                {walkers.map((walker) => <Sprite key={`walker-${walker.id}`} object={walker} catalog={catalog} walker look={lookOf(walker)} active={isActive(walker)} onChoose={choose} />)}
              </g>
              {/* The chosen building is drawn a second time above the shade, so the sorted things stay as they are. */}
              {lit && (
                <g className="town-spotlight">
                  <rect x={box.x - 4000} y={box.y - 4000} width={box.width + 8000} height={box.height + 8000} />
                  <Sprite object={lit} catalog={catalog} custom={custom} look="picked" active={false} />
                </g>
              )}
              {visitor && guest && <image key={`${visitor.x},${visitor.y}`} href={visitor.src} x={guest.left - guest.width / 2} y={guest.bottom - guest.height} width={guest.width} height={guest.height} className="town-visitor" />}
            </svg>
          )}
          {labels}
        </div>
      </div>
      <div ref={overlay} className="town-overlay">{children}</div>
    </div>
  );
}