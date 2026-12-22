import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";

import type { Placement, Town } from "../contract/bundle.ts";
import type { Catalog } from "../grid/catalog.ts";
import { blockedBy } from "../grid/edits.ts";
import { mapBox } from "../renderer/projection.ts";
import { keepOnMap, zoomView, type Camera, type View } from "./camera.ts";
import { mapPointAt, objectAt, tileAt } from "./hitTest.ts";

/** A press becomes a drag after moving this many pixels, so a shaky tap is still a tap. */
const DRAG_DISTANCE = 5;

interface PointerOptions {
  svg: RefObject<SVGSVGElement | null>;
  town: Town;
  catalog: Catalog;
  camera?: Camera;
  /** The picture about to be placed. While set, the tile under the pointer is tracked. */
  ghost?: Omit<Placement, "id" | "x" | "y"> | null;
  onObject?: (id: string) => void;
  onTile?: (x: number, y: number) => void;
  /** When given, things can be dragged. A whole drag reports once, when it ends. */
  onMove?: (id: string, x: number, y: number) => void;
  /** Why the thing being placed or dragged cannot go there, or "". */
  onBlocked?: (message: string) => void;
}

/**
 * Turns mouse, touch and wheel input into: pan, zoom, pinch, click, and drag a
 * thing. Holding Space or the middle button always pans, even on top of a thing.
 */
export default function usePointer({ svg, town, catalog, camera, ghost, onObject, onTile, onMove, onBlocked }: PointerOptions) {
  const drag = useRef<{ px: number; py: number; view: View; tile: number[]; target?: string; panning: boolean; moved: boolean } | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const space = useRef(false);
  const [hover, setHover] = useState<number[] | null>(null);
  const [held, setHeld] = useState<Placement | null>(null);

  useEffect(() => {
    const track = (e: KeyboardEvent) => { if (e.code === "Space") space.current = e.type === "keydown"; };
    window.addEventListener("keydown", track);
    window.addEventListener("keyup", track);
    return () => {
      window.removeEventListener("keydown", track);
      window.removeEventListener("keyup", track);
    };
  }, []);

  const pan = (next: (view: View) => View) => camera?.set((view) => keepOnMap(next(view), town));
  /** The middle of two fingers, measured from the middle of the map, and the gap between them. */
  const fingers = (view: View) => {
    const [a, b] = [...touches.current.values()];
    const { cx, cy } = mapBox(town);
    const middle = mapPointAt(svg.current!, (a.x + b.x) / 2, (a.y + b.y) / 2);
    return { x: (middle.x - cx) * view.zoom + view.x, y: (middle.y - cy) * view.zoom + view.y, gap: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const release = (id: number) => {
    touches.current.delete(id);
    drag.current = null;
    setHeld(null);
    onBlocked?.("");
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button === 2 || !svg.current) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = touches.current.size === 1 ? {
      px: e.clientX,
      py: e.clientY,
      view: camera?.get() ?? { x: 0, y: 0, zoom: 1 },
      tile: tileAt(svg.current, e.clientX, e.clientY),
      target: objectAt(e.target),
      panning: e.button === 1 || space.current,
      moved: false
    } : null;
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!svg.current) return;
    if (ghost) {
      const tile = tileAt(svg.current, e.clientX, e.clientY);
      if (hover?.[0] !== tile[0] || hover[1] !== tile[1]) setHover(tile);
      onBlocked?.(blockedBy(town, catalog, { ...ghost, id: "", x: tile[0], y: tile[1] }));
    }
    if (touches.current.size === 2 && touches.current.has(e.pointerId)) {
      if (!camera) return;
      const view = camera.get();
      const before = fingers(view);
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = fingers(view);
      if (before.gap) pan((current) => {
        const { zoom } = zoomView(current, current.zoom * (after.gap / before.gap - 1));
        const ratio = zoom / current.zoom;
        return { x: after.x - (before.x - current.x) * ratio, y: after.y - (before.y - current.y) * ratio, zoom };
      });
      return;
    }
    const start = drag.current;
    if (!start || !e.buttons) return;
    const dx = e.clientX - start.px;
    const dy = e.clientY - start.py;
    if (!start.moved && Math.hypot(dx, dy) < DRAG_DISTANCE) return;
    start.moved = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const object = onMove && !start.panning ? town.objects.find(({ id }) => id === start.target) : undefined;
    if (object) {
      const tile = tileAt(svg.current, e.clientX, e.clientY);
      const next = { ...object, x: object.x + tile[0] - start.tile[0], y: object.y + tile[1] - start.tile[1] };
      if (held?.x !== next.x || held.y !== next.y) setHeld(next);
      onBlocked?.(blockedBy(town, catalog, next));
    } else if (camera) {
      const unit = svg.current.getScreenCTM()!.a / camera.get().zoom;
      pan((view) => ({ ...view, x: start.view.x + dx / unit, y: start.view.y + dy / unit }));
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    const start = drag.current;
    if (start && !start.moved && e.button !== 1 && svg.current) {
      const [x, y] = tileAt(svg.current, e.clientX, e.clientY);
      if (start.target) onObject?.(start.target);
      else onTile?.(x, y);
    } else if (held) onMove?.(held.id, held.x, held.y);
    release(e.pointerId);
  };

  return {
    held,
    hover: ghost ? hover : null,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: (e: PointerEvent) => release(e.pointerId),
      onPointerLeave: (e: PointerEvent) => { release(e.pointerId); setHover(null); },
      onWheel: (e: { deltaY: number }) => camera?.set((view) => zoomView(view, e.deltaY < 0 ? 0.1 : -0.1))
    }
  };
}