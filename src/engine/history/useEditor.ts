import { useState } from "react";

import type { Town } from "../contract/bundle";
import type { Catalog } from "../grid/catalog";
import { applyCommand, type Command } from "./commands";

const MAX_STEPS = 30;

export default function useEditor(town: Town, catalog: Catalog, onChange: (town: Town) => void) {
  const [{ past, future }, setHistory] = useState<{ past: Town[]; future: Town[] }>({ past: [], future: [] });

  const undo = () => {
    const last = past.at(-1);
    if (!last) return;
    setHistory({ past: past.slice(0, -1), future: [town, ...future] });
    onChange(last);
  };
  const redo = () => {
    const [next, ...rest] = future;
    if (!next) return;
    setHistory({ past: [...past, town], future: rest });
    onChange(next);
  };
  const run = (command: Command) => {
    const next = applyCommand(town, catalog, command);
    if (typeof next === "string") return next;
    setHistory({ past: [...past, town].slice(-MAX_STEPS), future: [] });
    onChange(next);
    return "";
  };

  return { canUndo: past.length > 0, canRedo: future.length > 0, undo, redo, run };
}