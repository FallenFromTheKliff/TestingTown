import { HALF_HEIGHT, HALF_WIDTH, mapBox } from "../renderer/projection.ts";

/** x and y move the map, in map pixels at the current zoom. zoom 1 fits the screen. */
export interface View { x: number; y: number; zoom: number }

export const homeView: View = { x: 0, y: 0, zoom: 1 };

/** How far the visitor can zoom out and in. */
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 2.5;

/** How long after a wheel turn or a jump the map still counts as moving, in milliseconds. */
const SETTLE = 150;

/** The view after zooming by delta, keeping the middle of the screen in place. */
export const zoomView = (view: View, delta: number): View => {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom + delta));
  return { x: view.x * zoom / view.zoom, y: view.y * zoom / view.zoom, zoom };
};

/** Limit a view so the middle of the screen always stays on the map. */
export const keepOnMap = ({ x, y, zoom }: View, size: { cols: number; rows: number }): View => {
  const { cx, cy } = mapBox(size);
  const u = (cx - x / zoom) / HALF_WIDTH;
  const v = (cy - y / zoom) / HALF_HEIGHT;
  const column = Math.min(size.cols, Math.max(0, (u + v) / 2));
  const row = Math.min(size.rows, Math.max(0, (v - u) / 2));
  return { x: (cx - (column - row) * HALF_WIDTH) * zoom, y: (cy - (column + row) * HALF_HEIGHT) * zoom, zoom };
};

/**
 * Where the visitor is looking. It lives outside React: moving it writes the
 * position straight onto the map element, so dragging the map redraws nothing.
 *
 * stage   the element that holds the map. Panning changes only its transform;
 *         zooming changes --zoom, which sizes the map and places the labels.
 * overlay the element that holds popups. They keep their own size, so they get
 *         the position as --view-x, --view-y and --zoom instead.
 */
export const createCamera = () => {
  let view = homeView;
  let stage: HTMLElement | null = null;
  let overlay: HTMLElement | null = null;
  let gripped = false;
  let movedAt = -Infinity;
  const listeners = new Set<() => void>();

  const draw = () => {
    if (stage) {
      stage.style.transform = `translate(calc(${view.x} * var(--unit)), calc(${view.y} * var(--unit)))`;
      stage.style.setProperty("--zoom", String(view.zoom));
    }
    if (overlay) {
      overlay.style.setProperty("--view-x", String(view.x));
      overlay.style.setProperty("--view-y", String(view.y));
      overlay.style.setProperty("--zoom", String(view.zoom));
    }
  };

  return {
    get: () => view,
    set: (next: View | ((current: View) => View)) => {
      view = typeof next === "function" ? next(view) : next;
      movedAt = performance.now();
      draw();
      listeners.forEach((listener) => listener());
    },
    /** Set while a finger or the mouse is moving the map, even when it pauses for a moment. */
    grip: (on: boolean) => { gripped = on; },
    /** True while the map moves. The townspeople stand still then, so the map gets all the drawing time. */
    isMoving: () => gripped || performance.now() - movedAt < SETTLE,
    attach: (nextStage: HTMLElement | null, nextOverlay: HTMLElement | null) => {
      stage = nextStage;
      overlay = nextOverlay;
      draw();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    }
  };
};

export type Camera = ReturnType<typeof createCamera>;