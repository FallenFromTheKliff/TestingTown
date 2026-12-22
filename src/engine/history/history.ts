import type { Town } from "../contract/bundle.ts";

/** How many steps Undo can go back. */
export const MAX_STEPS = 30;

/**
 * The towns before and after the current one. Towns are never modified in place
 * and share everything an edit did not touch, so keeping 30 of them is cheap.
 */
export interface History { past: Town[]; future: Town[] }

export const emptyHistory: History = { past: [], future: [] };

/** Remember the town as it was before an edit. A new edit clears Redo. */
export const record = (history: History, before: Town): History => ({ past: [...history.past, before].slice(-MAX_STEPS), future: [] });

export const undo = ({ past, future }: History, now: Town): { history: History; town: Town } | null => {
  const town = past.at(-1);
  return town ? { town, history: { past: past.slice(0, -1), future: [now, ...future] } } : null;
};

export const redo = ({ past, future }: History, now: Town): { history: History; town: Town } | null => {
  const [town, ...rest] = future;
  return town ? { town, history: { past: [...past, now].slice(-MAX_STEPS), future: rest } } : null;
};