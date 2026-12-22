import { useState } from "react";

import type { Town } from "../contract/bundle.ts";
import type { Catalog } from "../grid/catalog.ts";
import { applyCommand, type Command } from "./commands.ts";
import { emptyHistory, record, redo, undo } from "./history.ts";

/**
 * Undo, redo and edits for an editor page. The page keeps the town itself and is
 * told about each new one through onChange.
 *
 * run() makes an edit and returns "" when it worked, or the reason it was refused.
 */
export default function useEditor(town: Town, catalog: Catalog, onChange: (town: Town) => void) {
  const [history, setHistory] = useState(emptyHistory);

  const step = (move: typeof undo) => {
    const result = move(history, town);
    if (!result) return;
    setHistory(result.history);
    onChange(result.town);
  };

  return {
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: () => step(undo),
    redo: () => step(redo),
    run: (command: Command) => {
      const next = applyCommand(town, catalog, command);
      if (typeof next === "string") return next;
      setHistory(record(history, town));
      onChange(next);
      return "";
    }
  };
}