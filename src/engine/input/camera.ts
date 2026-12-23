import { HALF_HEIGHT, HALF_WIDTH, mapBox } from "../renderer/projection";

import type { Town } from "../contract/bundle";

export interface View {
  x: number;
  y: number;
  zoom: number;
}
export interface Direction {
  x: number;
  y: number;
}
interface Screen {
  width: number;
  height: number;
}
type MapSize = Pick<Town, "cols" | "rows">;

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
const SETTLE = 200;

export const homeView: View = { x: 0, y: 0, zoom: 1 };

export const zoomView = (view: View, delta: number): View => {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom + delta));
  return { x: (view.x * zoom) / view.zoom, y: (view.y * zoom) / view.zoom, zoom };
};

export const keepOnMap = ({ x, y, zoom }: View, size: MapSize): View => {
  const { cx, cy } = mapBox(size);
  const u = (cx - x / zoom) / HALF_WIDTH;
  const v = (cy - y / zoom) / HALF_HEIGHT;
  const column = Math.min(size.cols, Math.max(0, (u + v) / 2));
  const row = Math.min(size.rows, Math.max(0, (v - u) / 2));
  return { x: (cx - (column - row) * HALF_WIDTH) * zoom, y: (cy - (column + row) * HALF_HEIGHT) * zoom, zoom };
};

export const lookAside = (view: View, { x, y }: Direction, distance: number, size: MapSize) =>
  keepOnMap({ ...view, x: view.x - x * distance, y: view.y - y * distance }, size);

export const lookFar = (view: View, way: Direction, size: MapSize) => {
  const { x, y } = way;
  const { cx, cy } = mapBox(size);
  const u = (cx - view.x / view.zoom) / HALF_WIDTH;
  const v = (cy - view.y / view.zoom) / HALF_HEIGHT;
  const steps =
    x > 0
      ? Math.min(2 * size.cols - v, v) - u
      : x < 0
        ? u - Math.max(-v, v - 2 * size.rows)
        : y > 0
          ? Math.min(2 * size.cols - u, 2 * size.rows + u) - v
          : v - Math.abs(u);
  const room = steps * (x ? HALF_WIDTH : HALF_HEIGHT) * view.zoom;
  return lookAside(view, way, room > 1 ? room : 1e6, size);
};

export const createCamera = () => {
  let view = homeView;
  let sharpZoom = view.zoom;
  let timer = 0;
  let gripped = false;
  let movedAt = -Infinity;
  let gliding: { from: View; animations: Animation[] } | null = null;
  let map: HTMLElement | null = null;
  let pinned: (HTMLElement | null)[] = [];
  const listeners = new Set<() => void>();

  const draw = () => {
    const move = `translate(calc(${view.x} * var(--unit)), calc(${view.y} * var(--unit)))`;
    if (map) map.style.transform = `${move} scale(${view.zoom / sharpZoom})`;
    pinned.forEach((layer) => {
      if (layer) layer.style.transform = move;
    });
  };
  const sharpen = () => {
    window.clearTimeout(timer);
    sharpZoom = view.zoom;
    map?.style.setProperty("--zoom", String(sharpZoom));
    draw();
  };
  const settle = () => {
    window.clearTimeout(timer);
    if (!gripped && !gliding && view.zoom !== sharpZoom) timer = window.setTimeout(sharpen, SETTLE);
  };
  const resize = () => pinned.forEach((layer) => layer?.style.setProperty("--zoom", String(view.zoom)));

  const live = (): View => {
    if (!gliding) return view;
    const { from, animations } = gliding;
    const done = animations[0].effect?.getComputedTiming().progress ?? 1;
    return { ...view, x: from.x + (view.x - from.x) * done, y: from.y + (view.y - from.y) * done };
  };
  const rest = () => {
    gliding = null;
    movedAt = performance.now();
    settle();
  };
  const halt = () => {
    if (!gliding) return;
    view = live();
    gliding.animations.forEach((animation) => animation.cancel());
    rest();
    draw();
  };

  return {
    get: live,
    set: (next: View | ((current: View) => View)) => {
      halt();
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
    glide: (goal: (now: View, end: View, screen: Screen) => View, speed: number, ease = false) => {
      const svg = map?.querySelector("svg");
      if (!map || !svg) return;
      const unit = svg.getBoundingClientRect().width / (svg.viewBox.baseVal.width * view.zoom);
      const screen = { width: map.clientWidth / unit, height: map.clientHeight / unit };
      const end = view;
      halt();
      const from = view;
      view = goal(from, end, screen);
      const seconds = Math.hypot(view.x - from.x, view.y - from.y) / (Math.max(screen.width, screen.height) * speed);
      if (seconds > 0.01) {
        const timing = { duration: seconds * 1000, easing: ease ? "ease-out" : "linear" };
        const slide = (layer: HTMLElement, scale = "") =>
          layer.animate(
            [from, view].map(({ x, y }) => ({ transform: `translate(${x * unit}px, ${y * unit}px)${scale}` })),
            timing
          );
        const animations = [
          slide(map, ` scale(${view.zoom / sharpZoom})`),
          ...pinned.flatMap((layer) => (layer ? [slide(layer)] : []))
        ];
        gliding = { from, animations };
        window.clearTimeout(timer);
        animations[0].onfinish = () => {
          if (gliding?.animations === animations) rest();
        };
      }
      movedAt = performance.now();
      draw();
      listeners.forEach((listener) => listener());
    },
    halt,
    isGliding: () => gliding !== null,
    grip: (on: boolean) => {
      if (gripped === on) return;
      gripped = on;
      settle();
    },
    isMoving: () => gripped || gliding !== null || performance.now() - movedAt < SETTLE,
    attach: (nextMap: HTMLElement | null, ...nextPinned: (HTMLElement | null)[]) => {
      halt();
      map = nextMap;
      pinned = nextPinned;
      resize();
      sharpen();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }
  };
};

export type Camera = ReturnType<typeof createCamera>;