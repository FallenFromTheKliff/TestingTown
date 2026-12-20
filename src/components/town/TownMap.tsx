import { useEffect, useId, useRef, useState, type CSSProperties, type Dispatch, type PointerEvent, type ReactNode, type Ref, type SetStateAction } from "react";

import { motion, type MotionProps } from "motion/react";
import { gsap } from "gsap";

import { BUILDINGS, VILLAGERS, assetOf, blockedBy, footprintOf, groundOf, homeView, mapBox, opensFor, rimOf, spriteBox, tileOf, zoomView, type Placement, type Theme, type Town, type View } from "../../data/townData";

import type { Role } from "../../types/authTypes";

const corner = (x: number, y: number) => `${(x - y) * 32} ${(x + y) * 16}`;
const outline = (x: number, y: number, cols: number, rows: number) => `M${corner(x, y)}L${corner(x + cols, y)}L${corner(x + cols, y + rows)}L${corner(x, y + rows)}Z`;
const none: Record<number, boolean> = {};
const glows = {
  neobrutalist: { picked: "sprite-outline-diwa-gold", hover: "cursor-pointer hover:sprite-outline-diwa-gold focus-visible:sprite-outline-diwa-gold" },
  minimalist: { picked: "sprite-outline-diwa-cyan", hover: "cursor-pointer hover:sprite-outline-diwa-cyan focus-visible:sprite-outline-diwa-cyan" }
};

interface TownMapProps {
  town: Town;
  view?: View;
  onView?: Dispatch<SetStateAction<View>>;
  ref?: Ref<HTMLDivElement>;
  className?: string;
  layer?: number;
  hidden?: Record<number, boolean>;
  armed?: boolean;
  selected?: string | null;
  spotlight?: boolean;
  ghost?: Omit<Placement, "id" | "x" | "y"> | null;
  role?: Role;
  groundIn?: MotionProps;
  objectsIn?: MotionProps;
  visitor?: { x: number; y: number; src: string } | null;
  grid?: boolean;
  theme?: Theme;
  onObject?: (id: string) => void;
  onTile?: (x: number, y: number) => void;
  onMove?: (id: string, x: number, y: number) => void;
  onBlocked?: (message: string) => void;
  onCancel?: () => void;
  labels?: ReactNode;
  children?: ReactNode;
}

export default function TownMap({ town, view = homeView, onView, ref, className = "", layer = 0, hidden = none, armed = false, selected, spotlight = false, ghost, role, groundIn, objectsIn, visitor, grid = false, theme = "neobrutalist", onObject, onTile, onMove, onBlocked, onCancel, labels, children }: TownMapProps) {
  const groundId = useId();
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ px: number; py: number; view: View; tile: number[]; target?: string; panning: boolean; moved: boolean } | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const space = useRef(false);
  const arrival = useRef<SVGGElement>(null);
  const [hover, setHover] = useState<number[] | null>(null);
  const [held, setHeld] = useState<Placement | null>(null);
  const { cols, rows, custom } = town;
  const box = mapBox(town);
  const visitorAt = visitor ? `${visitor.x},${visitor.y}` : "";
  const clickable = Boolean(onObject);
  const glow = glows[theme];

  useEffect(() => {
    const track = (e: KeyboardEvent) => { if (e.code === "Space") space.current = e.type === "keydown"; };
    window.addEventListener("keydown", track);
    window.addEventListener("keyup", track);
    return () => {
      window.removeEventListener("keydown", track);
      window.removeEventListener("keyup", track);
    };
  }, []);

  useEffect(() => {
    if (!visitorAt || !arrival.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tween = gsap.fromTo(arrival.current, { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: 0.35, ease: "back.out(2)" });
    return () => { tween.kill(); };
  }, [visitorAt]);

  const pixels = () => svg.current!.getScreenCTM()!.a;
  const pointAt = (x: number, y: number) => new DOMPoint(x, y).matrixTransform(svg.current!.getScreenCTM()!.inverse());
  const tileAt = (e: PointerEvent) => {
    const point = pointAt(e.clientX, e.clientY);
    return [Math.floor((point.x / 32 + point.y / 16) / 2), Math.floor((point.y / 16 - point.x / 32) / 2)];
  };
  const keepOnMap = ({ x, y, zoom }: View): View => {
    const u = (box.cx - x / zoom) / 32;
    const v = (box.cy - y / zoom) / 16;
    const column = Math.min(cols, Math.max(0, (u + v) / 2));
    const row = Math.min(rows, Math.max(0, (v - u) / 2));
    return { x: (box.cx - (column - row) * 32) * zoom, y: (box.cy - (column + row) * 16) * zoom, zoom };
  };
  const fingers = () => {
    const [a, b] = [...touches.current.values()];
    const middle = pointAt((a.x + b.x) / 2, (a.y + b.y) / 2);
    return { x: (middle.x - box.cx) * view.zoom + view.x, y: (middle.y - box.cy) * view.zoom + view.y, gap: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const release = (id: number) => { touches.current.delete(id); drag.current = null; setHeld(null); onBlocked?.(""); };

  const handleDown = (e: PointerEvent) => {
    if (e.button === 2) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const target = (e.target as Element).closest("[data-id]")?.getAttribute("data-id") ?? undefined;
    drag.current = touches.current.size === 1 ? { px: e.clientX, py: e.clientY, view, tile: tileAt(e), target, panning: e.button === 1 || space.current, moved: false } : null;
  };

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    const tile = tileAt(e);
    if (ghost) {
      if (hover?.[0] !== tile[0] || hover[1] !== tile[1]) setHover(tile);
      onBlocked?.(blockedBy(town, { ...ghost, id: "", x: tile[0], y: tile[1] }));
    }
    if (touches.current.size === 2 && touches.current.has(e.pointerId)) {
      const before = fingers();
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = fingers();
      if (before.gap) onView?.((current) => {
        const { zoom } = zoomView(current, current.zoom * (after.gap / before.gap - 1));
        const ratio = zoom / current.zoom;
        return keepOnMap({ x: after.x - (before.x - current.x) * ratio, y: after.y - (before.y - current.y) * ratio, zoom });
      });
      return;
    }
    const start = drag.current;
    if (!start || !e.buttons) return;
    const dx = e.clientX - start.px;
    const dy = e.clientY - start.py;
    if (!start.moved && Math.hypot(dx, dy) < 5) return;
    start.moved = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const object = town.objects.find(({ id }) => id === start.target);
    if (object && onMove && !start.panning) {
      const next = { ...object, x: object.x + tile[0] - start.tile[0], y: object.y + tile[1] - start.tile[1] };
      setHeld(next);
      onBlocked?.(blockedBy(town, next));
    } else {
      const unit = pixels() / view.zoom;
      onView?.((current) => keepOnMap({ ...current, x: start.view.x + dx / unit, y: start.view.y + dy / unit }));
    }
  };

  const handleUp = (e: PointerEvent) => {
    const start = drag.current;
    if (start && !start.moved && e.button !== 1) {
      const [x, y] = tileAt(e);
      if (start.target) onObject?.(start.target);
      else onTile?.(x, y);
    } else if (held) onMove?.(held.id, held.x, held.y);
    release(e.pointerId);
  };

  const depth = (object: Placement) => {
    const size = footprintOf(object, custom);
    return object.x + object.y + (size.cols + size.rows) / 2 + object.layer / 10;
  };
  const sprite = (object: Placement) => {
    const { id, asset, layer: level, flip } = object;
    const { left, bottom, width, height } = spriteBox(object, custom);
    const { name, src } = assetOf(asset, custom);
    const working = !layer || level === layer;
    const person = asset in VILLAGERS;
    const idle = !layer && !person && !opensFor(asset, role);
    const picked = selected === id || held?.id === id;
    const look = held?.id === id && blockedBy(town, held) ? "opacity-75 sprite-outline-diwa-magenta" : picked ? glow.picked : !working ? "opacity-35" : clickable && !armed && !idle ? glow.hover : "";
    return (
      <g
        key={id}
        data-id={id === "ghost" ? undefined : id}
        role={person ? "button" : undefined}
        tabIndex={person ? 0 : undefined}
        aria-label={person ? name : undefined}
        onKeyDown={person ? (e) => e.key === "Enter" && onObject?.(id) : undefined}
        className={`outline-none ${look} ${armed || !working || idle || id === "ghost" ? "pointer-events-none" : ""} ${id === "ghost" ? "opacity-70" : ""}`}
      >
        <image href={src} x={left - width / 2} y={bottom - height} width={width} height={height} transform={flip ? `translate(${left * 2} 0) scale(-1 1)` : undefined} className={asset in BUILDINGS ? "[clip-path:polygon(50%_0,96%_28%,96%_82%,50%_100%,4%_82%,4%_28%)]" : ""} />
      </g>
    );
  };

  const flat = theme === "minimalist";
  const ground = groundOf(town, theme);
  const rim = rimOf(town, flat);
  const lines = grid ? [
    ...Array.from({ length: cols + 1 }, (_, i) => `M${corner(i, 0)}L${corner(i, rows)}`),
    ...Array.from({ length: rows + 1 }, (_, i) => `M${corner(0, i)}L${corner(cols, i)}`)
  ].join("") : "";
  const preview = ghost && hover ? { ...ghost, id: "ghost", x: hover[0], y: hover[1] } : null;
  const focus = held ?? preview ?? (layer ? town.objects.find(({ id }) => id === selected) : undefined);
  const focusSize = focus && footprintOf(focus, custom);
  const focusBlocked = focus && blockedBy(town, focus);
  const shown = town.objects.filter((object) => !hidden[object.layer]).map((object) => held?.id === object.id ? held : object);
  const scenery = (preview && preview.layer > 1 ? [...shown, preview] : shown).map((object) => ({ id: object.id, depth: depth(object), node: sprite(object) })).toSorted((a, b) => a.depth - b.depth);
  const lit = spotlight ? scenery.find(({ id }) => id === selected) : undefined;
  const guest = visitor && spriteBox({ id: "visitor", asset: "visitor", x: visitor.x, y: visitor.y, layer: 2 });
  const frame = {
    viewBox: `${box.x} ${box.y} ${box.width} ${box.height}`,
    style: { width: `calc(${box.width * view.zoom} * var(--unit))`, height: `calc(${box.height * view.zoom} * var(--unit))`, transform: `translate(calc(-50% + ${view.x} * var(--unit)), calc(-50% + ${view.y} * var(--unit)))` },
    className: "absolute top-1/2 left-1/2 max-w-none overflow-visible will-change-transform"
  };
  const drawn = scenery.filter((item) => item !== lit);

  return (
    <div
      ref={ref}
      className={`@container-size absolute ${className}`}
      style={{ "--unit": `min(var(--map-width) / ${box.width}, 97cqh / ${box.height})` } as CSSProperties}
    >
      <div
        className="absolute inset-0 cursor-grab touch-none select-none"
        onWheel={(e) => onView?.((current) => zoomView(current, e.deltaY < 0 ? 0.1 : -0.1))}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={(e) => release(e.pointerId)}
        onPointerLeave={(e) => { release(e.pointerId); setHover(null); }}
        onContextMenu={(e) => { e.preventDefault(); onCancel?.(); }}
      >
        <motion.div {...groundIn} className="absolute inset-0">
          <svg ref={svg} {...frame}>
            {hidden[1] ? <path d={outline(0, 0, cols, rows)} vectorEffect="non-scaling-stroke" strokeWidth="2" strokeDasharray="8 6" className="fill-current/10 stroke-current/60" /> : (
              <>
                {flat ? (
                  <>
                    <path d={rim.soil} className="fill-flat-soil" />
                    <path d={rim.grass} className="fill-flat-lawn-dark" />
                    <path d={rim.top} className="fill-flat-lawn" />
                  </>
                ) : (
                  <>
                    <path d={rim.top} strokeWidth="4" strokeLinejoin="round" className="fill-none stroke-town-ink" />
                    <path d={rim.soil} strokeWidth="4" strokeLinejoin="round" paintOrder="stroke" className="fill-town-soil stroke-town-ink" />
                    <path d={rim.grass} strokeWidth="4" strokeLinejoin="round" paintOrder="stroke" className="fill-town-lawn-dark stroke-town-ink" />
                    <path d={rim.stones} strokeWidth="2" strokeLinejoin="round" className="fill-diwa-light-gray stroke-town-ink" />
                    <path d={rim.top} className="fill-town-lawn" />
                  </>
                )}
                <g transform="matrix(0.5 0.25 -0.5 0.25 0 0)">
                  {ground.tiles.map(({ src, turns, d }, index) => (
                    <g key={`${src}${turns}`}>
                      <pattern id={`${groundId}${index}`} width="64" height="64" patternUnits="userSpaceOnUse" patternTransform={`rotate(${turns * 90} 32 32)`}><image href={src} width="64" height="64" preserveAspectRatio="none" /></pattern>
                      <path d={d} fill={`url(#${groundId}${index})`} stroke={`url(#${groundId}${index})`} />
                    </g>
                  ))}
                  {flat ? <path d={ground.edges} vectorEffect="non-scaling-stroke" strokeWidth="1.25" strokeLinecap="square" className="fill-none stroke-town-ink/35" /> : <path d={ground.edges} strokeWidth="5.5" strokeLinecap="square" className="fill-none stroke-town-ink" />}
                  {ground.crossings.map(([x, y]) => <image key={`${x},${y}`} href={tileOf("intersection", theme)} x={x * 64} y={y * 64} width="128" height="128" />)}
                </g>
              </>
            )}
            {grid && <path d={lines} strokeWidth="1.5" className={`fill-none ${hidden[1] ? "stroke-current/35" : "stroke-diwa-dark-blue/45"}`} />}
            {focus && focusSize && <path d={outline(focus.x, focus.y, focusSize.cols, focusSize.rows)} strokeWidth="4" strokeLinejoin="round" className={focusBlocked ? "fill-diwa-magenta/55 stroke-diwa-magenta" : flat ? "fill-diwa-cyan/30 stroke-diwa-cyan" : "fill-diwa-gold/50 stroke-diwa-gold"} />}
          </svg>
        </motion.div>
        <motion.div {...objectsIn} className="absolute inset-0">
          <svg {...frame}>
            {drawn.map(({ node }) => node)}
            {lit && <rect x={box.x - 4000} y={box.y - 4000} width={box.width + 8000} height={box.height + 8000} className={`pointer-events-none ${flat ? "fill-black/15" : "fill-black/45"}`} />}
            {lit?.node}
            {visitor && guest && <g ref={arrival} className="pointer-events-none"><image href={visitor.src} x={guest.left - guest.width / 2} y={guest.bottom - guest.height} width={guest.width} height={guest.height} /></g>}
          </svg>
        </motion.div>
        {labels}
      </div>
      {children}
    </div>
  );
}