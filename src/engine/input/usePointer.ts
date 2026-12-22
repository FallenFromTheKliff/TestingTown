import { useEffect, useRef, useState, type PointerEvent, type RefObject, type WheelEvent } from "react";

import type { Placement, Town } from "../contract/bundle";
import type { Catalog } from "../grid/catalog";
import { blockedBy } from "../grid/edits";
import { homeView, keepOnMap, zoomView, type Camera, type View } from "./camera";
import { objectAt, tileAt, unitOf } from "./hitTest";

const DRAG_DISTANCE = 5;

interface Drag { px: number; py: number; view: View; unit: number; tile: number[]; target?: string; panning: boolean; moved: boolean };

interface PointerOptions {
  svg: RefObject<SVGSVGElement | null>;
  town: Town;
  catalog: Catalog;
  camera?: Camera;
  ghost?: Omit<Placement, "id" | "x" | "y"> | null;
  onObject?: (id: string) => void;
  onTile?: (x: number, y: number) => void;
  onMove?: (id: string, x: number, y: number) => void;
  onBlocked?: (message: string) => void;
}

export default function usePointer({ svg, town, catalog, camera, ghost, onObject, onTile, onMove, onBlocked }: PointerOptions) {
  const drag = useRef<Drag | null>(null);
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
  const fingers = (surface: Element, unit: number) => {
    const [a, b] = [...touches.current.values()];
    const { left, top, width, height } = surface.getBoundingClientRect();
    return { x: ((a.x + b.x) / 2 - left - width / 2) / unit, y: ((a.y + b.y) / 2 - top - height / 2) / unit, gap: Math.hypot(a.x - b.x, a.y - b.y) };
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
    const view = camera?.get() ?? homeView;
    drag.current = touches.current.size === 1 ? {
      px: e.clientX,
      py: e.clientY,
      view,
      unit: unitOf(svg.current) / view.zoom,
      tile: tileAt(svg.current, e.clientX, e.clientY),
      target: objectAt(e.target),
      panning: e.button === 1 || space.current,
      moved: false
    } : null;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!svg.current) return;
    if (ghost) {
      const [x, y] = tileAt(svg.current, e.clientX, e.clientY);
      if (hover?.[0] !== x || hover[1] !== y) {
        setHover([x, y]);
        onBlocked?.(blockedBy(town, catalog, { ...ghost, id: "", x, y }));
      }
    }
    if (camera && touches.current.size === 2 && touches.current.has(e.pointerId)) {
      const unit = unitOf(svg.current) / camera.get().zoom;
      const before = fingers(e.currentTarget, unit);
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = fingers(e.currentTarget, unit);
      if (before.gap) pan((view) => {
        const { zoom } = zoomView(view, view.zoom * (after.gap / before.gap - 1));
        const ratio = zoom / view.zoom;
        return { x: after.x - (before.x - view.x) * ratio, y: after.y - (before.y - view.y) * ratio, zoom };
      });
      return;
    }
    const start = drag.current;
    if (!start || !e.buttons) return;
    const dx = e.clientX - start.px;
    const dy = e.clientY - start.py;
    if (!start.moved && Math.hypot(dx, dy) < DRAG_DISTANCE) return;
    if (!start.moved) e.currentTarget.setPointerCapture(e.pointerId);
    start.moved = true;
    const object = onMove && !start.panning ? town.objects.find(({ id }) => id === start.target) : undefined;
    if (!object) return pan((view) => ({ ...view, x: start.view.x + dx / start.unit, y: start.view.y + dy / start.unit }));
    const [column, row] = tileAt(svg.current, e.clientX, e.clientY);
    const next = { ...object, x: object.x + column - start.tile[0], y: object.y + row - start.tile[1] };
    if (held?.x === next.x && held.y === next.y) return;
    setHeld(next);
    onBlocked?.(blockedBy(town, catalog, next));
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
      onWheel: (e: WheelEvent) => { if (e.deltaY) camera?.set((view) => zoomView(view, e.deltaY < 0 ? 0.1 : -0.1)); }
    }
  };
}