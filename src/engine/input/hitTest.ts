import { toTile } from "../renderer/projection.ts";

/**
 * What is under the pointer. The browser already knows which drawn thing is
 * front-most at that point, and every sprite carries its id, so the engine asks
 * the browser instead of repeating the drawing order here. Things that cannot be
 * chosen are switched off for the pointer in town.css.
 */
export const objectAt = (target: EventTarget | null) => target instanceof Element ? target.closest("[data-id]")?.getAttribute("data-id") ?? undefined : undefined;

/** A point on the screen as a point on the map. */
export const mapPointAt = (svg: SVGSVGElement, x: number, y: number) => new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()!.inverse());

export const tileAt = (svg: SVGSVGElement, x: number, y: number) => {
  const point = mapPointAt(svg, x, y);
  return toTile(point.x, point.y);
};