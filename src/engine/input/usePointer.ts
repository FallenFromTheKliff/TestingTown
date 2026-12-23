import { useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject, type WheelEvent } from "react";

import type { Placement, Town } from "../contract/bundle";
import type { Catalog } from "../grid/catalog";
import { blockedBy } from "../grid/edits";
import { joinSpots, middleOf, nearestJoin, openEnds, rowFrom, type JoinSpot, type Piece, type Point } from "../grid/joining";
import { mapBox, toScreen, toTile } from "../renderer/projection";
import { homeView, keepOnMap, zoomView, type Camera, type View } from "./camera";

const DRAG_DISTANCE = 5;
const GRAB_DISTANCE = 22;

interface Screen { x: number; y: number; unit: number };
interface Press { px: number; py: number; view: View; screen: Screen; at: Point; target?: string; panning: boolean; moved: boolean; end?: Point; spots?: JoinSpot[] };

interface PointerOptions {
  svg: RefObject<SVGSVGElement | null>;
  town: Town;
  catalog: Catalog;
  camera?: Camera;
  ghost?: Omit<Piece, "x" | "y"> | null;
  snap?: boolean;
  onObject?: (id: string) => void;
  onTile?: (x: number, y: number) => void;
  onJoin?: (pieces: Piece[]) => void;
  onMove?: (id: string, to: Partial<Piece>) => void;
  onBlocked?: (message: string) => void;
}

const tileOf = ({ x, y }: Point) => ({ x: Math.floor(x), y: Math.floor(y) });
const objectAt = (target: EventTarget) => target instanceof Element ? target.closest("[data-id]")?.getAttribute("data-id") ?? undefined : undefined;

export default function usePointer({ svg, town, catalog, camera, ghost, snap = false, onObject, onTile, onJoin, onMove, onBlocked }: PointerOptions) {
  const press = useRef<Press | null>(null);
  const touches = useRef(new Map<number, Point>());
  const pinch = useRef<{ screen: Screen; last: Point & { gap: number } } | null>(null);
  const waiting = useRef<{ frame: number; work: () => void } | null>(null);
  const space = useRef(false);
  const [hover, setHover] = useState<{ tile: Point; spot?: JoinSpot } | null>(null);
  const [held, setHeld] = useState<Placement | null>(null);
  const [row, setRow] = useState<Piece[]>([]);
  const { asset, layer = 0 } = snap && ghost ? ghost : {};
  const { ends, spots } = useMemo(() => asset ? { ends: openEnds(town, catalog, { asset, layer }), spots: joinSpots(town, catalog, { asset, layer }) } : { ends: [], spots: [] }, [town, catalog, asset, layer]);

  const discard = () => {
    if (waiting.current) cancelAnimationFrame(waiting.current.frame);
    waiting.current = null;
  };
  const finish = () => {
    const work = waiting.current?.work;
    discard();
    work?.();
  };
  const later = (work: () => void) => {
    if (waiting.current) waiting.current.work = work;
    else waiting.current = { work, frame: requestAnimationFrame(finish) };
  };

  useEffect(() => {
    const track = (e: KeyboardEvent) => { if (e.code === "Space") space.current = e.type === "keydown"; };
    window.addEventListener("keydown", track);
    window.addEventListener("keyup", track);
    return () => {
      window.removeEventListener("keydown", track);
      window.removeEventListener("keyup", track);
      if (waiting.current) cancelAnimationFrame(waiting.current.frame);
      waiting.current = null;
      camera?.grip(false);
    };
  }, [camera]);

  const viewNow = () => camera?.get() ?? homeView;
  const measure = (): Screen => {
    const { left, top, width, height } = svg.current!.getBoundingClientRect();
    const { x, y, zoom } = viewNow();
    const unit = width / mapBox(town).width / zoom;
    return { x: left + width / 2 - x * unit, y: top + height / 2 - y * unit, unit };
  };
  const placeAt = (screen: Screen, x: number, y: number) => {
    const view = viewNow();
    const { cx, cy } = mapBox(town);
    return toTile(((x - screen.x) / screen.unit - view.x) / view.zoom + cx, ((y - screen.y) / screen.unit - view.y) / view.zoom + cy);
  };
  const endAt = (at: Point, { unit }: Screen) => {
    const from = toScreen(at.x, at.y);
    const distanceTo = (end: Point) => {
      const to = toScreen(end.x, end.y);
      return Math.hypot(to.x - from.x, to.y - from.y) * unit * viewNow().zoom;
    };
    return ends.filter((end) => distanceTo(end) <= GRAB_DISTANCE).toSorted((a, b) => distanceTo(a) - distanceTo(b))[0];
  };

  const pan = (next: (view: View) => View) => camera?.set((view) => keepOnMap(next(view), town));
  const fingers = (screen: Screen) => {
    const [a, b] = [...touches.current.values()];
    return { x: ((a.x + b.x) / 2 - screen.x) / screen.unit, y: ((a.y + b.y) / 2 - screen.y) / screen.unit, gap: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const release = (id: number) => {
    touches.current.delete(id);
    press.current = null;
    pinch.current = null;
    camera?.grip(false);
    setHeld(null);
    setRow([]);
    onBlocked?.("");
  };

  const point = (x: number, y: number) => {
    if (!svg.current || !ghost) return;
    const at = placeAt(measure(), x, y);
    const tile = tileOf(at);
    const spot = nearestJoin(spots, at);
    if (hover?.tile.x !== tile.x || hover.tile.y !== tile.y || hover.spot !== spot) setHover({ tile, spot });
    onBlocked?.(spot ? "" : blockedBy(town, catalog, { ...ghost, id: "", ...tile }));
  };
  const squeeze = () => {
    if (!pinch.current || touches.current.size !== 2) return;
    const before = pinch.current.last;
    const after = fingers(pinch.current.screen);
    pinch.current.last = after;
    if (before.gap) pan((view) => {
      const { zoom } = zoomView(view, view.zoom * (after.gap / before.gap - 1));
      const ratio = zoom / view.zoom;
      return { x: after.x - (before.x - view.x) * ratio, y: after.y - (before.y - view.y) * ratio, zoom };
    });
  };
  const carry = (start: Press, object: Placement, x: number, y: number) => {
    const at = placeAt(start.screen, x, y);
    const [from, to] = [tileOf(start.at), tileOf(at)];
    if (snap) start.spots ??= joinSpots(town, catalog, { asset: object.asset, layer: object.layer, except: object.id });
    const middle = middleOf(town, catalog, object);
    const spot = nearestJoin(start.spots ?? [], { x: middle.x + at.x - start.at.x, y: middle.y + at.y - start.at.y }, "middle");
    const next = spot ? { ...spot.piece, id: object.id } : { ...object, x: object.x + to.x - from.x, y: object.y + to.y - from.y };
    if (!held || held.x !== next.x || held.y !== next.y || held.flip !== next.flip || held.dx !== next.dx || held.dy !== next.dy) setHeld(next);
    onBlocked?.(blockedBy(town, catalog, next));
    return next;
  };
  const rowTo = (start: Press, x: number, y: number) => start.end && ghost ? rowFrom(town, catalog, ghost, start.end, placeAt(start.screen, x, y)) : [];
  const carried = (start: Press) => onMove && !start.panning ? town.objects.find(({ id }) => id === start.target) : undefined;

  const onPointerDown = (e: PointerEvent) => {
    if (e.button === 2 || !svg.current) return;
    finish();
    camera?.halt();
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const screen = measure();
    if (touches.current.size === 1) {
      const at = placeAt(screen, e.clientX, e.clientY);
      const panning = e.button === 1 || space.current;
      press.current = { px: e.clientX, py: e.clientY, view: viewNow(), screen, at, target: objectAt(e.target), panning, moved: false, end: panning ? undefined : endAt(at, screen) };
      return;
    }
    press.current = null;
    setHeld(null);
    setRow([]);
    if (touches.current.size !== 2 || !camera) return;
    camera.grip(true);
    pinch.current = { screen, last: fingers(screen) };
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!svg.current) return;
    const { clientX: x, clientY: y, pointerId } = e;
    if (touches.current.has(pointerId)) touches.current.set(pointerId, { x, y });
    if (pinch.current) return later(squeeze);
    const start = press.current;
    if (!start || !e.buttons) return ghost ? later(() => point(x, y)) : undefined;
    if (!start.moved && Math.hypot(x - start.px, y - start.py) < DRAG_DISTANCE) return;
    if (!start.moved) e.currentTarget.setPointerCapture(pointerId);
    start.moved = true;
    if (start.end) return later(() => setRow(rowTo(start, x, y)));
    const object = carried(start);
    if (object) return later(() => carry(start, object, x, y));
    camera?.grip(true);
    later(() => pan((view) => ({ ...view, x: start.view.x + (x - start.px) / start.screen.unit, y: start.view.y + (y - start.py) / start.screen.unit })));
  };

  const onPointerUp = (e: PointerEvent) => {
    const start = press.current;
    if (start && (!start.moved || start.end)) discard();
    else finish();
    const object = start?.moved && !start.end ? carried(start) : undefined;
    if (start && !start.moved && e.button !== 1) {
      const at = placeAt(start.screen, e.clientX, e.clientY);
      const spot = nearestJoin(spots, at);
      const tile = tileOf(at);
      if (start.target) onObject?.(start.target);
      else if (spot) onJoin?.([spot.piece]);
      else onTile?.(tile.x, tile.y);
    } else if (start?.end) {
      const pieces = rowTo(start, e.clientX, e.clientY);
      if (pieces.length) onJoin?.(pieces);
    } else if (start && object) {
      const { x, y, dx, dy, flip } = carry(start, object, e.clientX, e.clientY);
      onMove?.(object.id, dx === object.dx && dy === object.dy && flip === object.flip ? { x, y } : { x, y, dx, dy, flip });
    }
    release(e.pointerId);
  };

  const pointed = ghost && hover ? [hover.spot && spots.includes(hover.spot) ? hover.spot.piece : { ...ghost, ...hover.tile }] : [];

  return {
    held,
    ends,
    previews: row.length ? row : pointed,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: (e: PointerEvent) => release(e.pointerId),
      onPointerLeave: (e: PointerEvent) => { finish(); release(e.pointerId); setHover(null); },
      onWheel: (e: WheelEvent) => { if (e.deltaY) camera?.set((view) => zoomView(view, e.deltaY < 0 ? 0.1 : -0.1)); }
    }
  };
}