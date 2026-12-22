import type { CSSProperties } from "react";

import type { Town } from "../contract/bundle.ts";
import { mapBox } from "./projection.ts";

/**
 * Styles that keep a label or popup on a point of the map. They are fixed text:
 * the camera changes the values they refer to, so nothing is redrawn while the
 * map moves.
 */
const anchor = (town: Pick<Town, "cols" | "rows">, x: number, y: number, shiftX: string, shiftY: string): CSSProperties => {
  const { cx, cy } = mapBox(town);
  return { left: `calc(50% + (${x - cx} * var(--zoom) + ${shiftX}) * var(--unit))`, top: `calc(50% + (${y - cy} * var(--zoom) + ${shiftY}) * var(--unit))` };
};

/** For things inside the moving map ("labels"). */
export const anchorOnMap = (town: Pick<Town, "cols" | "rows">, x: number, y: number) => anchor(town, x, y, "0", "0");

/** For things above the map that must follow it ("children"). */
export const anchorOverMap = (town: Pick<Town, "cols" | "rows">, x: number, y: number) => anchor(town, x, y, "var(--view-x)", "var(--view-y)");