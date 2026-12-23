import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type RefObject, type WheelEvent } from "react";

import type { Placement, Town } from "../contract/bundle";
import { joinTiles, lineOf, type Catalog } from "../grid/catalog";
import { blockedBy } from "../grid/edits";
import { joinSpots, jointsOf, loosePiece, nearestJoin, rowFrom, type JoinSpot, type Piece, type Point } from "../grid/joining";
import { mapBox, toScreen, toTile } from "../renderer/projection";
import { homeView, keepOnMap, zoomView, type Camera, type View } from "./camera";

const DRAG_DISTANCE = { mouse: 5, touch: 10 };
const HOLD_TIME = 400;
const ABOVE_FINGER = 56;
const NEARBY = [8, 16];
const GRAB_DISTANCE = 22;

interface Screen {
  x: number;
  y: number;
  unit: number;
}
interface Press {
  touch: boolean;
  px: number;
  py: number;
  view: View;
  screen: Screen;
  at: Point;
  target?: string;
  grabbed?: string;
  holding?: boolean;
  panning: boolean;
  moved: boolean;
  end?: Point;
  spots?: JoinSpot[];
}

interface PointerOptions {
  svg: RefObject<SVGSVGElement | null>;
  town: Town;
  catalog: Catalog;
  camera?: Camera;
  ghost?: Omit<Piece, "x" | "y"> | null;
  snap?: boolean;
  selected?: string | null;
  onObject?: (id: string) => void;
  onTile?: (x: number, y: number) => void;
  onJoin?: (pieces: Piece[]) => void;
  onMove?: (id: string, to: Partial<Piece>) => void;
  onBlocked?: (message: string) => void;
  onCancel?: () => void;
}

const tileOf = ({ x, y }: Point) => ({ x: Math.floor(x), y: Math.floor(y) });
const samePiece = (a: Piece | undefined, b: Piece) =>
  Boolean(a) &&
  a!.x === b.x &&
  a!.y === b.y &&
  (a!.dx ?? 0) === (b.dx ?? 0) &&
  (a!.dy ?? 0) === (b.dy ?? 0) &&
  Boolean(a!.flip) === Boolean(b.flip);
const objectAt = (target: EventTarget) =>
  target instanceof Element ? (target.closest("[data-id]")?.getAttribute("data-id") ?? undefined) : undefined;

const objectNear = (x: number, y: number) => {
  for (const distance of NEARBY) {
    for (let turn = 0; turn < 8; turn++) {
      const angle = (turn * Math.PI) / 4;
      const found = document.elementFromPoint(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance);
      const id = found && objectAt(found);
      if (id) return id;
    }
  }
  return undefined;
};

export default function usePointer({
  svg,
  town,
  catalog,
  camera,
  ghost,
  snap = false,
  selected,
  onObject,
  onTile,
  onJoin,
  onMove,
  onBlocked,
  onCancel
}: PointerOptions) {
  const press = useRef<Press | null>(null);
  const touches = useRef(new Map<number, Point>());
  const pinch = useRef<{ screen: Screen; last: Point & { gap: number } } | null>(null);
  const waiting = useRef<{ frame: number; work: () => void } | null>(null);
  const space = useRef(false);
  const holdTimer = useRef(0);
  const [hover, setHover] = useState<Point | null>(null);
  const [held, setHeld] = useState<Placement | null>(null);
  const [row, setRow] = useState<Piece[]>([]);
  const { asset, layer = 0 } = snap && ghost ? ghost : {};
  const { joints, spots } = useMemo(
    () =>
      asset
        ? { joints: jointsOf(town, catalog, { asset, layer }), spots: joinSpots(town, catalog, { asset, layer }) }
        : { joints: [], spots: [] },
    [town, catalog, asset, layer]
  );

  const fenceAt = (at: Point) =>
    ghost && snap && layer > 1 && joinTiles(catalog, ghost.asset, town.custom)
      ? (nearestJoin(spots, at)?.piece ?? loosePiece(town, catalog, ghost, at))
      : undefined;
  const pointed = ghost && hover ? (fenceAt(hover) ?? { ...ghost, ...tileOf(hover) }) : undefined;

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
    const track = (e: KeyboardEvent) => {
      if (e.code === "Space") space.current = e.type === "keydown";
    };
    window.addEventListener("keydown", track);
    window.addEventListener("keyup", track);
    return () => {
      window.removeEventListener("keydown", track);
      window.removeEventListener("keyup", track);
      if (waiting.current) cancelAnimationFrame(waiting.current.frame);
      waiting.current = null;
      window.clearTimeout(holdTimer.current);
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
    return joints.filter((end) => distanceTo(end) <= GRAB_DISTANCE).toSorted((a, b) => distanceTo(a) - distanceTo(b))[0];
  };

  const pan = (next: (view: View) => View) => camera?.set((view) => keepOnMap(next(view), town));
  const fingers = (screen: Screen) => {
    const [a, b] = [...touches.current.values()];
    return {
      x: ((a.x + b.x) / 2 - screen.x) / screen.unit,
      y: ((a.y + b.y) / 2 - screen.y) / screen.unit,
      gap: Math.hypot(a.x - b.x, a.y - b.y)
    };
  };
  const release = (id: number) => {
    window.clearTimeout(holdTimer.current);
    if (press.current?.touch) setHover(null);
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
    const next = fenceAt(at) ?? { ...ghost, ...tileOf(at) };
    if (!samePiece(pointed, next)) setHover(at);
    onBlocked?.(blockedBy(town, catalog, { ...next, id: "" }));
  };
  const squeeze = () => {
    if (!pinch.current || touches.current.size !== 2) return;
    const before = pinch.current.last;
    const after = fingers(pinch.current.screen);
    pinch.current.last = after;
    if (before.gap)
      pan((view) => {
        const { zoom } = zoomView(view, view.zoom * (after.gap / before.gap - 1));
        const ratio = zoom / view.zoom;
        return { x: after.x - (before.x - view.x) * ratio, y: after.y - (before.y - view.y) * ratio, zoom };
      });
  };
  const carry = (start: Press, object: Placement, x: number, y: number) => {
    const at = placeAt(start.screen, x, y);
    const [from, to] = [tileOf(start.at), tileOf(at)];
    if (snap) start.spots ??= joinSpots(town, catalog, { asset: object.asset, layer: object.layer, except: object.id });
    const { middle } = lineOf(catalog, object, town.custom);
    const spot = nearestJoin(start.spots ?? [], { x: middle.x + at.x - start.at.x, y: middle.y + at.y - start.at.y }, "middle");
    const next = spot ? { ...spot.piece, id: object.id } : { ...object, x: object.x + to.x - from.x, y: object.y + to.y - from.y };
    if (!held || !samePiece(held, next)) setHeld(next);
    onBlocked?.(blockedBy(town, catalog, next));
    return next;
  };
  const rowTo = (start: Press, x: number, y: number) =>
    start.end && ghost ? rowFrom(town, catalog, ghost, start.end, placeAt(start.screen, x, y)) : [];
  const carried = (start: Press) => {
    const id = start.touch ? start.grabbed : start.target;
    return onMove && !start.panning ? town.objects.find((object) => object.id === id) : undefined;
  };
  const isOnSelected = (x: number, y: number) => {
    const picture = selected && svg.current?.closest(".cursor-grab")?.querySelector(`[data-id="${CSS.escape(selected)}"] image`);
    if (!picture) return false;
    const { left, right, top, bottom } = picture.getBoundingClientRect();
    const reach = DRAG_DISTANCE.touch;
    return x > left - reach && x < right + reach && y > top - reach && y < bottom + reach;
  };
  const place = (start: Press, x: number, y: number) => {
    const at = placeAt(start.screen, x, y);
    const fence = fenceAt(at);
    const tile = tileOf(at);
    if (fence) onJoin?.([fence]);
    else onTile?.(tile.x, tile.y);
  };
  const isOnMap = (start: Press, x: number, y: number) => {
    const at = placeAt(start.screen, x, y);
    return at.x >= 0 && at.y >= 0 && at.x < town.cols && at.y < town.rows;
  };
  const holdAt = (start: Press) => {
    start.holding = true;
    start.end = undefined;
    point(start.px, start.py - ABOVE_FINGER);
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button === 2 || !svg.current) return;
    finish();
    camera?.halt();
    window.clearTimeout(holdTimer.current);
    const { clientX: x, clientY: y, pointerId, pointerType } = e;
    touches.current.set(pointerId, { x, y });
    const screen = measure();
    if (touches.current.size === 1) {
      const at = placeAt(screen, x, y);
      const touch = pointerType === "touch";
      const panning = e.button === 1 || space.current;
      const start: Press = {
        touch,
        px: x,
        py: y,
        view: viewNow(),
        screen,
        at,
        target: objectAt(e.target),
        grabbed: touch && selected && isOnSelected(x, y) ? selected : undefined,
        panning,
        moved: false,
        end: panning ? undefined : endAt(at, screen)
      };
      press.current = start;
      if (touch && ghost) holdTimer.current = window.setTimeout(() => holdAt(start), HOLD_TIME);
      return;
    }
    press.current = null;
    setHover(null);
    setHeld(null);
    setRow([]);
    onBlocked?.("");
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
    if (!start || !e.buttons) return ghost && e.pointerType !== "touch" ? later(() => point(x, y)) : undefined;
    if (start.holding) return later(() => point(x, y - ABOVE_FINGER));
    const slack = start.touch ? DRAG_DISTANCE.touch : DRAG_DISTANCE.mouse;
    if (!start.moved && Math.hypot(x - start.px, y - start.py) < slack) return;
    window.clearTimeout(holdTimer.current);
    if (!start.moved) e.currentTarget.setPointerCapture(pointerId);
    start.moved = true;
    if (start.end) return later(() => setRow(rowTo(start, x, y)));
    const object = carried(start);
    if (object) return later(() => carry(start, object, x, y));
    camera?.grip(true);
    const [right, down] = [(x - start.px) / start.screen.unit, (y - start.py) / start.screen.unit];
    later(() => pan((view) => ({ ...view, x: start.view.x + right, y: start.view.y + down })));
  };

  const onPointerUp = (e: PointerEvent) => {
    const { clientX: x, clientY: y, pointerId } = e;
    const start = press.current;
    if (start && (!start.moved || start.end)) discard();
    else finish();
    const object = start?.moved && !start.end ? carried(start) : undefined;
    if (start?.holding) {
      if (isOnMap(start, x, y - ABOVE_FINGER)) place(start, x, y - ABOVE_FINGER);
    } else if (start && !start.moved && e.button !== 1) {
      const target = start.target ?? (start.touch && !ghost ? objectNear(x, y) : undefined);
      if (target) onObject?.(target);
      else place(start, x, y);
    } else if (start?.end) {
      const pieces = rowTo(start, x, y);
      if (pieces.length) onJoin?.(pieces);
    } else if (start && object) {
      const next = carry(start, object, x, y);
      const isTurned = next.dx !== object.dx || next.dy !== object.dy || next.flip !== object.flip;
      onMove?.(object.id, isTurned ? { x: next.x, y: next.y, dx: next.dx, dy: next.dy, flip: next.flip } : { x: next.x, y: next.y });
    }
    release(pointerId);
  };

  return {
    held,
    joints,
    previews: row.length ? row : pointed ? [pointed] : [],
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: (e: PointerEvent) => release(e.pointerId),
      onContextMenu: (e: MouseEvent) => {
        e.preventDefault();
        if (!touches.current.size) onCancel?.();
      },
      onPointerLeave: (e: PointerEvent) => {
        finish();
        release(e.pointerId);
        setHover(null);
      },
      onWheel: (e: WheelEvent) => {
        if (e.deltaY) camera?.set((view) => zoomView(view, e.deltaY < 0 ? 0.1 : -0.1));
      }
    }
  };
}