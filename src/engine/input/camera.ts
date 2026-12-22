import { HALF_HEIGHT, HALF_WIDTH, mapBox } from "../renderer/projection";

import type { Town } from "../contract/bundle";

export interface View { x: number; y: number; zoom: number };

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
const SETTLE = 200;

export const homeView: View = { x: 0, y: 0, zoom: 1 };

export const zoomView = (view: View, delta: number): View => {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom + delta));
  return { x: view.x * zoom / view.zoom, y: view.y * zoom / view.zoom, zoom };
};

export const keepOnMap = ({ x, y, zoom }: View, size: Pick<Town, "cols" | "rows">): View => {
  const { cx, cy } = mapBox(size);
  const u = (cx - x / zoom) / HALF_WIDTH;
  const v = (cy - y / zoom) / HALF_HEIGHT;
  const column = Math.min(size.cols, Math.max(0, (u + v) / 2));
  const row = Math.min(size.rows, Math.max(0, (v - u) / 2));
  return { x: (cx - (column - row) * HALF_WIDTH) * zoom, y: (cy - (column + row) * HALF_HEIGHT) * zoom, zoom };
};

export const createCamera = () => {
  let view = homeView;
  let sharpZoom = view.zoom;
  let timer = 0;
  let gripped = false;
  let movedAt = -Infinity;
  let map: HTMLElement | null = null;
  let pinned: (HTMLElement | null)[] = [];
  const listeners = new Set<() => void>();

  const draw = () => {
    const move = `translate(calc(${view.x} * var(--unit)), calc(${view.y} * var(--unit)))`;
    if (map) map.style.transform = `${move} scale(${view.zoom / sharpZoom})`;
    pinned.forEach((layer) => { if (layer) layer.style.transform = move; });
  };
  const sharpen = () => {
    window.clearTimeout(timer);
    sharpZoom = view.zoom;
    map?.style.setProperty("--zoom", String(sharpZoom));
    draw();
  };
  const settle = () => {
    window.clearTimeout(timer);
    if (!gripped && view.zoom !== sharpZoom) timer = window.setTimeout(sharpen, SETTLE);
  };
  const resize = () => pinned.forEach((layer) => layer?.style.setProperty("--zoom", String(view.zoom)));

  return {
    get: () => view,
    set: (next: View | ((current: View) => View)) => {
      const { zoom } = view;
      view = typeof next === "function" ? next(view) : next;
      movedAt = performance.now();
      if (view.zoom !== zoom) {
        settle();
        resize();
      }
      draw();
      listeners.forEach((listener) => listener());
    },
    grip: (on: boolean) => {
      if (gripped === on) return;
      gripped = on;
      settle();
    },
    isMoving: () => gripped || performance.now() - movedAt < SETTLE,
    attach: (nextMap: HTMLElement | null, ...nextPinned: (HTMLElement | null)[]) => {
      map = nextMap;
      pinned = nextPinned;
      resize();
      sharpen();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    }
  };
};

export type Camera = ReturnType<typeof createCamera>;