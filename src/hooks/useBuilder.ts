import { useEffect, useMemo, useState } from "react";

import { catalogOf, saveTown } from "../data/townData";
import { MAX_NUDGE, type Asset, type Theme, type Town } from "../engine/contract/bundle";
import { assetOf, joinTiles, spotOf } from "../engine/grid/catalog";
import { turnedPiece, type Piece } from "../engine/grid/joining";
import useEditor from "../engine/history/useEditor";
import useUnsavedGuard from "./useUnsavedGuard";

import type { Command } from "../engine/history/commands";

interface Question {
  message: string;
  description: string;
  confirmText: string;
  cancelText?: string;
  onConfirm: () => void;
}

interface BuilderOptions {
  town: Town;
  theme: Theme;
  onSave: (town: Town) => void;
  onClose: () => void;
}

const layoutOf = (town: Town) => JSON.stringify({ ...town, custom: undefined });
const clamp = (value: number) => Math.max(-MAX_NUDGE, Math.min(MAX_NUDGE, value));

export default function useBuilder({ town: savedTown, theme, onSave, onClose }: BuilderOptions) {
  const catalog = catalogOf(theme);
  const [town, setTown] = useState(savedTown);
  const { canUndo, canRedo, undo, redo, run: edit } = useEditor(town, catalog, setTown);
  const [stored, setStored] = useState({ town, failed: false });
  const [layer, setLayer] = useState(2);
  const [hidden, setHidden] = useState<Record<number, boolean>>({});
  const [grid, setGrid] = useState(false);
  const [tool, setTool] = useState<string | null>(null);
  const [detailed, setDetailed] = useState(false);
  const [offset, setOffset] = useState({ dx: 0, dy: 0 });
  const [selected, setSelected] = useState<string | null>(null);
  const [category, setCategory] = useState("all");
  const [tab, setTab] = useState<"add" | "map">("add");
  const [moving, setMoving] = useState(true);
  const [warning, setWarning] = useState("");
  const [blocked, setBlocked] = useState("");
  const [guiding, setGuiding] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [turned, setTurned] = useState(false);
  const [snap, setSnap] = useState(true);
  const [joining, setJoining] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);
  const changed = useMemo(
    () => town !== stored.town && (town.custom !== stored.town.custom || layoutOf(town) !== layoutOf(stored.town)),
    [town, stored.town]
  );
  useUnsavedGuard(changed);
  const { cols, rows, custom, objects } = town;
  const object = objects.find(({ id }) => id === selected);
  const assetId = object?.asset ?? (detailed ? tool : null);
  const asset = assetId ? assetOf(catalog, assetId, custom) : null;
  const armed = tool ? assetOf(catalog, tool, custom) : null;
  const alert = blocked || warning;
  const place = object && spotOf(catalog, object, custom);
  const spot = place ? `column ${Math.round(place.x) + 1}, row ${Math.round(place.y) + 1}` : "changes every copy";
  const ghost = useMemo(() => (tool ? { asset: tool, layer, flip: turned, ...offset } : null), [tool, layer, offset, turned]);
  const categories = ["all", ...(layer === 1 ? ["tiles", "roads"] : ["buildings", "decoration", "characters"]), "custom"];
  const placed = object?.asset ?? tool;
  const canSnap = Boolean(placed && layer > 1 && joinTiles(catalog, placed, custom));
  const canDetail = Boolean(tool && (layer > 1 || tool.startsWith("custom-")));
  const status = stored.failed ? "Save failed" : changed ? "Unsaved changes" : "Saved";

  const save = () => {
    if (changed) onSave(town);
    saveTown(town).then(
      () => setStored({ town, failed: false }),
      () => setStored({ town, failed: true })
    );
  };
  const leave = () =>
    changed
      ? setQuestion({
          message: "Leave without saving?",
          description: "The changes you made since your last save will be lost.",
          confirmText: "LEAVE",
          cancelText: "STAY",
          onConfirm: onClose
        })
      : onClose();
  const cancel = () => {
    setTool(null);
    setSelected(null);
    setDetailed(false);
    setOffset({ dx: 0, dy: 0 });
    setTurned(false);
    setBlocked("");
    setWarning("");
    setMoving(true);
  };
  const toggleLayer = (level: number) => {
    cancel();
    setHidden({ ...hidden, [level]: !hidden[level] });
  };
  const work = (level: number) => {
    cancel();
    if (level !== layer) setCategory("all");
    setLayer(level);
    setHidden({ ...hidden, [level]: false });
  };
  const pickTab = (next: typeof tab) => {
    cancel();
    setTab(next);
  };
  const openDetails = () => {
    setDetailed(true);
    setMoving(false);
  };
  const select = (id: string) => {
    cancel();
    setSelected(id);
  };

  const run = (command: Command) => {
    const reason = edit(command);
    if (reason) setWarning(reason);
    return !reason;
  };

  const remove = () => {
    if (!object) return;
    run({ type: "delete", id: object.id });
    cancel();
  };
  const flip = () => {
    if (object) {
      const { x, y, dx, dy, flip } =
        canSnap && snap ? turnedPiece(town, catalog, object) : { ...object, flip: !object.flip || undefined };
      run({ type: "move", id: object.id, to: { x, y, dx, dy, flip } });
    } else if (tool && layer > 1) setTurned(!turned);
  };
  const arm = (id: string) => {
    work(assetOf(catalog, id, custom).layer);
    if (tool !== id) setTool(id);
  };
  const handleTile = (x: number, y: number) => {
    if (!tool) return cancel();
    if (layer === 1) run({ type: "paintTile", tile: tool, x, y });
    else run({ type: "place", object: { id: crypto.randomUUID(), asset: tool, x, y, layer, flip: turned || undefined, ...offset } });
  };
  const handleJoin = (pieces: Piece[]) =>
    run({ type: "placeMany", objects: pieces.map((piece) => ({ ...piece, id: crypto.randomUUID() })) });
  const resize = (x: number, y: number) => run({ type: "resize", cols: cols + x, rows: rows + y });

  const moveBy = (x: number, y: number) => {
    if (object) run({ type: "move", id: object.id, to: { x: object.x + x, y: object.y + y } });
  };
  const nudge = (x: number, y: number) => {
    const [dx, dy] = [(object?.dx ?? 0) + x, (object?.dy ?? 0) + y];
    if (object) run({ type: "move", id: object.id, to: canSnap ? { dx, dy } : { dx: clamp(dx), dy: clamp(dy) } });
    else setOffset({ dx: clamp(offset.dx + x), dy: clamp(offset.dy + y) });
  };
  const setCopyLayer = (level: number) => {
    if (!object || level === object.layer || !run({ type: "setLayer", id: object.id, layer: level })) return;
    setLayer(level);
    setHidden({ ...hidden, [level]: false });
  };

  const updateAsset = (patch: Partial<Asset>) => {
    if (assetId) run({ type: "setPicture", code: assetId, patch });
  };
  const addAsset = (next: Asset) => {
    const id = `custom-${crypto.randomUUID()}`;
    run({ type: "setPicture", code: id, patch: next });
    work(next.layer);
    setFile(null);
    setTab("add");
    setCategory("custom");
    setTool(id);
  };

  useEffect(() => {
    if (!warning) return;
    const timer = window.setTimeout(() => setWarning(""), 3500);
    return () => window.clearTimeout(timer);
  }, [warning]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (guiding || file || question || joining || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)
        return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
        e.preventDefault();
        if (key === "y" || e.shiftKey) redo();
        else undo();
      } else if (e.key === "Escape") cancel();
      else if (key === "f" && !e.ctrlKey && !e.metaKey && !e.altKey) flip();
      else if (e.key === "Delete" || e.key === "Backspace") remove();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  return {
    town,
    canUndo,
    canRedo,
    undo,
    redo,
    run,
    status,
    save,
    leave,
    cancel,
    layer,
    hidden,
    work,
    toggleLayer,
    setCopyLayer,
    grid,
    setGrid,
    tab,
    pickTab,
    tool,
    armed,
    arm,
    ghost,
    turned,
    flip,
    snap,
    setSnap,
    canSnap,
    canDetail,
    openDetails,
    handleTile,
    handleJoin,
    object,
    spot,
    selected,
    select,
    remove,
    moving,
    setMoving,
    moveBy,
    nudge,
    asset,
    assetId,
    updateAsset,
    addAsset,
    category,
    setCategory,
    categories,
    alert,
    warning,
    setWarning,
    setBlocked,
    resize,
    guiding,
    setGuiding,
    file,
    setFile,
    joining,
    setJoining,
    question,
    setQuestion
  };
}

export type Builder = ReturnType<typeof useBuilder>;