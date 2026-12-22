import { useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from "react";

import type { Placement, Town } from "../contract/bundle.ts";
import type { Catalog } from "../grid/catalog.ts";
import { blockedBy } from "../grid/edits.ts";
import { joinSpots, middleOf, nearestJoin, openEnds, rowFrom, type JoinSpot, type Piece, type Point } from "../grid/joining.ts";
import { mapBox, toScreen, toTilePoint } from "../renderer/projection.ts";
import { homeView, keepOnMap, zoomView, type Camera, type View } from "./camera.ts";
import { objectAt } from "./hitTest.ts";

/** A press becomes a drag after moving this many pixels, so a shaky tap is still a tap. */
const DRAG_DISTANCE = 5;

/** How near a plus sign a finger must land to draw a row from it, in pixels. The sign can be grabbed over twice this width. */
const GRAB_DISTANCE = 22;

/** Where the middle of the map would be on the screen at rest, and the screen size of one map pixel at zoom 1. */
interface Screen { x: number; y: number; unit: number }

interface Press {
  px: number;
  py: number;
  view: View;
  screen: Screen;
  at: Point;
  target?: string;
  panning: boolean;
  moved: boolean;
  /** The plus sign the press started on. Dragging from it draws a row. */
  end?: Point;
  /** Where the dragged thing could join, worked out once when the drag begins. */
  spots?: JoinSpot[];
}

interface PointerOptions {
  svg: RefObject<SVGSVGElement | null>;
  town: Town;
  catalog: Catalog;
  camera?: Camera;
  /** The picture about to be placed. While set, the tile under the pointer is tracked. */
  ghost?: Omit<Piece, "x" | "y"> | null;
  /** Join fences and other joining pictures end to end. Off gives plain placing by tile. */
  snap?: boolean;
  onObject?: (id: string) => void;
  onTile?: (x: number, y: number) => void;
  /** Pieces that join what is already there: one after a tap, several after drawing a row. */
  onJoin?: (pieces: Piece[]) => void;
  /** When given, things can be dragged. A whole drag reports once, when it ends. */
  onMove?: (id: string, to: Partial<Piece>) => void;
  /** Why the thing being placed or dragged cannot go there, or "". */
  onBlocked?: (message: string) => void;
}

const tileOf = ({ x, y }: Point) => ({ x: Math.floor(x), y: Math.floor(y) });

/**
 * Turns mouse, touch and wheel input into: pan, zoom, pinch, click, drag a thing,
 * and draw a row of joining pieces. Holding Space or the middle button always
 * pans, even on top of a thing.
 *
 * Fingers report faster than the screen redraws. Only the last position before
 * each redraw is used, and the size of the map is measured once per press.
 */
export default function usePointer({ svg, town, catalog, camera, ghost, snap = false, onObject, onTile, onJoin, onMove, onBlocked }: PointerOptions) {
  const drag = useRef<Press | null>(null);
  const touches = useRef(new Map<number, Point>());
  const pinch = useRef<{ screen: Screen; last: { x: number; y: number; gap: number } } | null>(null);
  const waiting = useRef<{ frame: number; work: () => void } | null>(null);
  const space = useRef(false);
  const [hover, setHover] = useState<{ tile: Point; spot?: JoinSpot } | null>(null);
  const [held, setHeld] = useState<Placement | null>(null);
  const [row, setRow] = useState<Piece[]>([]);
  const joining = snap && onJoin ? ghost : null;
  const asset = joining?.asset;
  const layer = joining?.layer;
  const ends = useMemo(() => asset && layer ? openEnds(town, catalog, { asset, layer }) : [], [town, catalog, asset, layer]);
  const spots = useMemo(() => asset && layer ? joinSpots(town, catalog, { asset, layer }) : [], [town, catalog, asset, layer]);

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

  /** Do this just before the next redraw, in place of anything still waiting. */
  const later = (work: () => void) => {
    if (waiting.current) waiting.current.work = work;
    else waiting.current = { work, frame: requestAnimationFrame(finish) };
  };
  const finish = () => {
    const last = waiting.current;
    waiting.current = null;
    if (last) cancelAnimationFrame(last.frame);
    last?.work();
  };

  const discard = () => {
    if (waiting.current) cancelAnimationFrame(waiting.current.frame);
    waiting.current = null;
  };

  const viewNow = () => camera?.get() ?? homeView;
  const measure = (): Screen => {
    const { a, d, e, f } = svg.current!.getScreenCTM()!;
    const { x, y, zoom } = viewNow();
    const { cx, cy } = mapBox(town);
    const unit = a / zoom;
    return { x: a * cx + e - x * unit, y: d * cy + f - y * unit, unit };
  };
  /** A point on the screen as a place on the map in tiles, with its fraction. */
  const placeAt = (screen: Screen, x: number, y: number) => {
    const view = viewNow();
    const { cx, cy } = mapBox(town);
    return toTilePoint(((x - screen.x) / screen.unit - view.x) / view.zoom + cx, ((y - screen.y) / screen.unit - view.y) / view.zoom + cy);
  };
  const endAt = (at: Point, { unit }: Screen) => {
    const scale = unit * viewNow().zoom;
    const from = toScreen(at.x, at.y);
    const near = ends.map((end) => {
      const to = toScreen(end.x, end.y);
      return { end, distance: Math.hypot(to.x - from.x, to.y - from.y) * scale };
    }).filter(({ distance }) => distance <= GRAB_DISTANCE);
    return near.toSorted((a, b) => a.distance - b.distance)[0]?.end;
  };

  const pan = (next: (view: View) => View) => camera?.set((view) => keepOnMap(next(view), town));
  /** The middle of two fingers, in the same measure as the view, and the gap between them. */
  const fingers = (screen: Screen) => {
    const [a, b] = [...touches.current.values()];
    return { x: ((a.x + b.x) / 2 - screen.x) / screen.unit, y: ((a.y + b.y) / 2 - screen.y) / screen.unit, gap: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const release = (id: number) => {
    touches.current.delete(id);
    drag.current = null;
    pinch.current = null;
    camera?.grip(false);
    setHeld(null);
    setRow([]);
    onBlocked?.("");
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button === 2 || !svg.current) return;
    finish();
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const screen = measure();
    if (touches.current.size === 1) {
      const at = placeAt(screen, e.clientX, e.clientY);
      const panning = e.button === 1 || space.current;
      drag.current = { px: e.clientX, py: e.clientY, view: viewNow(), screen, at, target: objectAt(e.target), panning, moved: false, end: panning ? undefined : endAt(at, screen) };
      return;
    }
    drag.current = null;
    setHeld(null);
    setRow([]);
    if (touches.current.size === 2 && camera) {
      camera.grip(true);
      pinch.current = { screen, last: fingers(screen) };
    }
  };

  /** Show where the picture would go. */
  const point = (x: number, y: number) => {
    if (!svg.current || !ghost) return;
    const at = placeAt(measure(), x, y);
    const tile = tileOf(at);
    const spot = nearestJoin(spots, at);
    if (hover?.tile.x !== tile.x || hover.tile.y !== tile.y || hover.spot !== spot) setHover({ tile, spot });
    onBlocked?.(spot ? "" : blockedBy(town, catalog, { ...ghost, id: "", ...tile }));
  };

  const squeeze = () => {
    const now = pinch.current;
    if (!now || touches.current.size !== 2) return;
    const before = now.last;
    const after = fingers(now.screen);
    now.last = after;
    if (before.gap) pan((current) => {
      const { zoom } = zoomView(current, current.zoom * (after.gap / before.gap - 1));
      const ratio = zoom / current.zoom;
      return { x: after.x - (before.x - current.x) * ratio, y: after.y - (before.y - current.y) * ratio, zoom };
    });
  };

  const carry = (start: Press, object: Placement, x: number, y: number) => {
    const at = placeAt(start.screen, x, y);
    const [from, to] = [tileOf(start.at), tileOf(at)];
    if (snap && !start.spots) start.spots = joinSpots(town, catalog, { asset: object.asset, layer: object.layer, except: object.id });
    const middle = middleOf(town, catalog, object);
    const spot = nearestJoin(start.spots ?? [], { x: middle.x + at.x - start.at.x, y: middle.y + at.y - start.at.y }, "middle");
    const next = spot ? { ...spot.piece, id: object.id } : { ...object, x: object.x + to.x - from.x, y: object.y + to.y - from.y };
    if (!held || held.x !== next.x || held.y !== next.y || held.flip !== next.flip || held.dx !== next.dx || held.dy !== next.dy) setHeld(next);
    onBlocked?.(blockedBy(town, catalog, next));
    return next;
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!svg.current) return;
    const { clientX: x, clientY: y, pointerId } = e;
    if (touches.current.has(pointerId)) touches.current.set(pointerId, { x, y });
    if (pinch.current) return later(squeeze);
    const start = drag.current;
    if (!start || !e.buttons) return ghost ? later(() => point(x, y)) : undefined;
    if (!start.moved && Math.hypot(x - start.px, y - start.py) < DRAG_DISTANCE) return;
    start.moved = true;
    e.currentTarget.setPointerCapture(pointerId);
    if (start.end && ghost) {
      const { end } = start;
      return later(() => setRow(rowFrom(town, catalog, { asset: ghost.asset, layer: ghost.layer }, end, placeAt(start.screen, x, y))));
    }
    const object = onMove && !start.panning ? town.objects.find(({ id }) => id === start.target) : undefined;
    if (object) return later(() => carry(start, object, x, y));
    if (!camera) return;
    camera.grip(true);
    later(() => pan((view) => ({ ...view, x: start.view.x + (x - start.px) / start.screen.unit, y: start.view.y + (y - start.py) / start.screen.unit })));
  };

  const onPointerUp = (e: PointerEvent) => {
    const start = drag.current;
    if (start && (!start.moved || start.end)) discard();
    else finish();
    if (start && !start.moved && e.button !== 1 && svg.current) {
      const at = placeAt(start.screen, e.clientX, e.clientY);
      const spot = nearestJoin(spots, at);
      const tile = tileOf(at);
      if (start.target) onObject?.(start.target);
      else if (spot) onJoin?.([spot.piece]);
      else onTile?.(tile.x, tile.y);
    } else if (start?.moved && start.end && ghost) {
      const pieces = rowFrom(town, catalog, { asset: ghost.asset, layer: ghost.layer }, start.end, placeAt(start.screen, e.clientX, e.clientY));
      if (pieces.length) onJoin?.(pieces);
    } else if (start?.moved && onMove && !start.panning) {
      const object = town.objects.find(({ id }) => id === start.target);
      if (object) {
        const { x, y, dx, dy, flip } = carry(start, object, e.clientX, e.clientY);
        onMove(object.id, dx === object.dx && dy === object.dy && flip === object.flip ? { x, y } : { x, y, dx, dy, flip });
      }
    }
    release(e.pointerId);
  };

  const previews = useMemo((): Piece[] => {
    if (row.length) return row;
    if (!ghost || !hover) return [];
    // After a piece is placed the places to join are new, so an old one no longer counts.
    return [hover.spot && spots.includes(hover.spot) ? hover.spot.piece : { ...ghost, ...hover.tile }];
  }, [row, ghost, hover, spots]);

  return {
    held,
    /** What placing now would add. */
    previews,
    /** Where to draw plus signs. */
    ends,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: (e: PointerEvent) => release(e.pointerId),
      onPointerLeave: (e: PointerEvent) => { finish(); release(e.pointerId); setHover(null); },
      onWheel: (e: { deltaY: number }) => camera?.set((view) => zoomView(view, e.deltaY < 0 ? 0.1 : -0.1))
    }
  };
}