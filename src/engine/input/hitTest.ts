import { HALF_HEIGHT, HALF_WIDTH } from "../renderer/projection";

export const objectAt = (target: EventTarget) => target instanceof Element ? target.closest("[data-id]")?.getAttribute("data-id") ?? undefined : undefined;

export const unitOf = (svg: SVGSVGElement) => svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;

export const tileAt = (svg: SVGSVGElement, clientX: number, clientY: number) => {
  const { left, top } = svg.getBoundingClientRect();
  const unit = unitOf(svg);
  const x = ((clientX - left) / unit + svg.viewBox.baseVal.x) / HALF_WIDTH;
  const y = ((clientY - top) / unit + svg.viewBox.baseVal.y) / HALF_HEIGHT;
  return [Math.floor((x + y) / 2), Math.floor((y - x) / 2)];
};