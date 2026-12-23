import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { TbAdjustmentsHorizontal, TbArrowBackUp, TbArrowDown, TbArrowForwardUp, TbArrowLeft, TbArrowRight, TbArrowUp, TbCheck, TbDeviceFloppy, TbDownload, TbEye, TbEyeOff, TbFlipVertical, TbGrid4X4, TbHammer, TbMagnet, TbMinus, TbPhotoPlus, TbPlus, TbRefresh, TbTrash, TbUpload, TbX } from "react-icons/tb";

import { BUILDER_ASSETS, catalog, createTown, saveTown } from "../../data/townData";
import { LAYERS, MAX_NUDGE, type Asset, type Theme, type Town } from "../../engine/contract/bundle";
import { assetOf } from "../../engine/grid/catalog";
import { joinTiles, type Piece } from "../../engine/grid/joining";
import { validateTown } from "../../engine/grid/validate";
import useEditor from "../../engine/history/useEditor";
import useCamera from "../../engine/input/useCamera";
import { tileOf } from "../../engine/renderer/groundArt";
import TownMap from "../../engine/renderer/TownMap";
import { pressedTone, townStyles } from "../../utils/styles";
import useUnsavedGuard from "../../hooks/useUnsavedGuard";

import type { Command } from "../../engine/history/commands";

import ConfirmModal from "../ui/ConfirmModal";
import AddPicture from "./AddPicture";
import JoinSettings from "./JoinSettings";
import LayerIcon from "./LayerIcon";
import LayersGuide from "./LayersGuide";
import MapArrows from "../town/MapArrows";
import MapZoom from "../town/MapZoom";
import SpeedDisplay from "../town/SpeedDisplay";

const arrows = [["up", TbArrowUp, 0, -1, "col-start-2"], ["left", TbArrowLeft, -1, 0, "col-start-1 row-start-2"], ["down", TbArrowDown, 0, 1, "row-start-2"], ["right", TbArrowRight, 1, 0, "row-start-2"]] as const;
const tabs = [["add", "Add", TbPlus], ["map", "Map & Backup", TbGrid4X4]] as const;
const { pill, square, choice, fileButton, field, heading } = townStyles;
const act = window.matchMedia("(pointer: coarse)").matches ? "Tap" : "Click";
const MIN_PIXELS = 16;
const layoutOf = (town: Town) => JSON.stringify({ ...town, custom: undefined });
const clamp = (value: number) => Math.max(-MAX_NUDGE, Math.min(MAX_NUDGE, value));

interface Question { message: string; description: string; confirmText: string; cancelText?: string; onConfirm: () => void };

interface TownBuilderProps {
  town: Town;
  theme: Theme;
  timing: boolean;
  animated: boolean;
  showArrows: boolean;
  showTips: boolean;
  onSave: (town: Town) => void;
  onClose: () => void;
}

export default function TownBuilder({ town: savedTown, theme, timing, animated, showArrows, showTips, onSave, onClose }: TownBuilderProps) {
  const [town, setTown] = useState(savedTown);
  const { canUndo, canRedo, undo, redo, run: edit } = useEditor(town, catalog, setTown);
  const camera = useCamera();
  const [stored, setStored] = useState({ town, failed: false });
  const [layer, setLayer] = useState(2);
  const [hidden, setHidden] = useState<Record<number, boolean>>({});
  const [grid, setGrid] = useState(false);
  const [tool, setTool] = useState<string | null>(null);
  const [detailed, setDetailed] = useState(false);
  const [offset, setOffset] = useState({ dx: 0, dy: 0 });
  const [selected, setSelected] = useState<string | null>(null);
  const [category, setCategory] = useState("all");
  const [tab, setTab] = useState<typeof tabs[number][0]>("add");
  const [moving, setMoving] = useState(true);
  const [sizing, setSizing] = useState<number | null>(null);
  const [warning, setWarning] = useState("");
  const [blocked, setBlocked] = useState("");
  const [guiding, setGuiding] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [turned, setTurned] = useState(false);
  const [snap, setSnap] = useState(true);
  const [joining, setJoining] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);
  const changed = useMemo(() => town !== stored.town && (town.custom !== stored.town.custom || layoutOf(town) !== layoutOf(stored.town)), [town, stored.town]);
  useUnsavedGuard(changed);
  const { cols, rows, custom, objects } = town;
  const object = objects.find(({ id }) => id === selected);
  const assetId = object?.asset ?? (detailed ? tool : null);
  const asset = assetId ? assetOf(catalog, assetId, custom) : null;
  const armed = tool ? assetOf(catalog, tool, custom) : null;
  const isCustom = assetId?.startsWith("custom-");
  const alert = blocked || warning;
  const ghost = useMemo(() => tool ? { asset: tool, layer, flip: turned, ...offset } : null, [tool, layer, offset, turned]);
  const categories = ["all", ...(layer === 1 ? ["tiles", "roads"] : ["buildings", "decoration", "characters"]), "custom"];
  const choices = [...BUILDER_ASSETS, ...Object.keys(custom ?? {}).filter((id) => id.startsWith("custom-"))]
    .map((id) => ({ id, ...assetOf(catalog, id, custom) }))
    .filter((item) => (layer === 1) === (item.layer === 1) && (category === "all" || (category === "custom" ? item.id.startsWith("custom-") : item.category === category)))
    .toSorted((a, b) => Number(b.layer === layer) - Number(a.layer === layer));
  const placed = object?.asset ?? tool;
  const canSnap = Boolean(placed && layer > 1 && joinTiles(catalog, placed, custom));
  const hasPlus = canSnap && snap && objects.some((item) => item.asset === tool && item.layer === layer);
  const tip = object && asset ? `Drag ${asset.name} to move it, or use the arrows`
    : armed ? armed.layer === 1 ? `${act} tiles to paint ${armed.name.toLowerCase()}` : hasPlus ? `${act} beside a plus sign to join, or drag from it to draw a row` : `${act} a free tile to place ${armed.name}`
    : layer === 1 ? "Pick a ground tile below, then paint the map" : `Pick something to add to Layer\u00A0${layer}, or ${act.toLowerCase()} an item to edit it`;

  const save = () => {
    if (changed) onSave(town);
    saveTown(town).then(() => setStored({ town, failed: false }), () => setStored({ town, failed: true }));
  };
  const leave = () => changed ? setQuestion({ message: "Leave without saving?", description: "The changes you made since your last save will be lost.", confirmText: "LEAVE", cancelText: "STAY", onConfirm: onClose }) : onClose();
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
    if (object) run({ type: "move", id: object.id, to: { flip: !object.flip || undefined } });
    else if (tool && layer > 1) setTurned(!turned);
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
  const handleJoin = (pieces: Piece[]) => run({ type: "placeMany", objects: pieces.map((piece) => ({ ...piece, id: crypto.randomUUID() })) });
  const resize = (x: number, y: number) => run({ type: "resize", cols: cols + x, rows: rows + y });

  const updateAsset = (patch: Partial<Asset>) => { if (assetId) run({ type: "setPicture", code: assetId, patch }); };
  const rescale = () => {
    if (sizing && sizing !== asset?.scale) updateAsset({ scale: sizing });
    setSizing(null);
  };
  const removeAsset = () => {
    if (assetId) run({ type: "deletePicture", code: assetId });
    cancel();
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

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(town)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: `detached-town-${new Date().toISOString().slice(0, 10)}.json` }).click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const restore = async (e: ChangeEvent<HTMLInputElement>) => {
    const backup = e.target.files?.[0];
    e.target.value = "";
    if (!backup) return;
    const next = validateTown(await backup.text(), catalog);
    if (!next) return setWarning("That file is not a backup of this town");
    setQuestion({ message: "Replace this town?", description: "The backup you chose will take the place of the town you see now.", confirmText: "REPLACE", onConfirm: () => { run({ type: "replace", town: next }); cancel(); } });
  };
  const choosePicture = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.files?.[0];
    e.target.value = "";
    if (next) setFile(next);
  };

  useEffect(() => {
    if (!warning) return;
    const timer = window.setTimeout(() => setWarning(""), 3500);
    return () => window.clearTimeout(timer);
  }, [warning]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (guiding || file || question || joining || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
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

  const nudge = (x: number, y: number) => {
    if (object) run({ type: "move", id: object.id, to: { dx: clamp((object.dx ?? 0) + x), dy: clamp((object.dy ?? 0) + y) } });
    else setOffset({ dx: clamp(offset.dx + x), dy: clamp(offset.dy + y) });
  };
  const pad = (label: string, onStep: (x: number, y: number) => void) => (
    <div>
      <b className="mb-1.5 block font-helvetica text-xs">{label}</b>
      <div className="grid w-max grid-cols-3 gap-1.5">
        {arrows.map(([way, Icon, x, y, place]) => <button key={way} type="button" onClick={() => onStep(x, y)} aria-label={`${label}, ${way}`} className={`${square} md:size-10 ${place}`}><Icon size={20} /></button>)}
      </div>
    </div>
  );
  const switcher = (label: string, value: number, onPick: (level: number) => void) => (
    <div role="group" aria-label={label} className="flex gap-1.5">
      {LAYERS.slice(0, 2).toReversed().map(({ level, name }) => <button key={level} type="button" aria-pressed={value === level} onClick={() => onPick(level)} className={townStyles.layerChoice}>{level} {name}</button>)}
    </div>
  );
  const copyLayer = object && switcher("This copy is on", object.layer, (level) => { if (level !== object.layer && run({ type: "setLayer", id: object.id, layer: level })) { setLayer(level); setHidden({ ...hidden, [level]: false }); } });
  const guideButton = <button type="button" onClick={() => setGuiding(true)} aria-label="How layers work" className={`${square} rounded-full! font-helvetica font-bold md:size-7.5`}>?</button>;

  const layerRows = (
    <div className="flex flex-col gap-1.5">
      {LAYERS.map(({ level, name }) => {
        const count = objects.filter((item) => item.layer === level).length;
        return (
          <div key={level} className="flex items-center gap-1.5">
            <button type="button" aria-pressed={layer === level} onClick={() => work(level)} className={townStyles.layerRow}>
              <LayerIcon level={level} active={layer === level} />
              <span className={hidden[level] ? "opacity-75" : ""}>
                <b className="block font-helvetica leading-tight">{level} {name}</b>
                <span className="block text-xs">{hidden[level] ? "Hidden" : level === 1 ? `${cols * rows} tiles` : `${count} ${count === 1 ? "item" : "items"}`}</span>
              </span>
            </button>
            <button type="button" onClick={() => toggleLayer(level)} aria-label={`${hidden[level] ? "Show" : "Hide"} layer ${level}`} className={townStyles.eye}>{hidden[level] ? <TbEyeOff size={22} /> : <TbEye size={22} />}</button>
          </div>
        )
      })}
    </div>
  );
  const gridToggle = (
    <button type="button" role="checkbox" aria-checked={grid} onClick={() => setGrid(!grid)} className={townStyles.toggle}>
      <span aria-hidden="true" className={`grid size-5.5 place-items-center rounded-md border-2 border-diwa-dark-blue ${grid ? "bg-diwa-gold" : "bg-white"}`}>{grid && <TbCheck size={16} strokeWidth={4} />}</span>
      Tile grid
    </button>
  );
  const sizeSteps = ([["Columns", cols, 1, 0], ["Rows", rows, 0, 1]] as const).map(([label, value, x, y]) => (
    <div key={label} className="flex items-center text-sm max-md:text-base">
      <span className="flex-1">{label}</span>
      <button type="button" onClick={() => resize(-x, -y)} aria-label={`Remove one: ${label}`} className={square}><TbMinus size={18} /></button>
      <output className="w-10 text-center font-helvetica font-bold">{value}</output>
      <button type="button" onClick={() => resize(x, y)} aria-label={`Add one: ${label}`} className={square}><TbPlus size={18} /></button>
    </div>
  ));
  const fileButtons = (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={download} className={fileButton}><TbDownload size={17} />Download</button>
      <label className={fileButton}><TbUpload size={17} />Restore<input type="file" accept="application/json,.json" onChange={restore} className="sr-only" /></label>
      <button type="button" onClick={() => setQuestion({ message: "Reset the town?", description: "Every item goes back to the starting layout. Pictures you added stay in your assets.", confirmText: "RESET", onConfirm: () => { run({ type: "replace", town: { ...createTown(), custom } }); cancel(); } })} className={`${fileButton} col-span-2`}><TbRefresh size={17} />Reset to the starting town</button>
    </div>
  );

  const status = stored.failed ? "Save failed" : changed ? "Unsaved changes" : "Saved";
  const picker = (className: string) => <label className={`${pill} bg-diwa-orange ${className}`}><TbPhotoPlus size={20} /><span className="max-md:sr-only">ADD PICTURE</span><input type="file" accept="image/svg+xml,image/png" onChange={choosePicture} className="sr-only" /></label>;
  const chips = categories.map((item) => <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)} className={`${choice} min-h-9.5 shrink-0 rounded-full px-4 capitalize ${pressedTone}`}>{item}</button>);
  const cards = choices.length ? choices.map((item) => (
    <button key={item.id} type="button" aria-pressed={tool === item.id} onClick={() => arm(item.id)} className={townStyles.assetCard}>
      {item.layer === 1 ? <span className="grid size-19 scale-y-50 place-items-center"><img src={tileOf(catalog, item.id, theme, custom)} alt="" draggable="false" className="size-13 rotate-45 border-2 border-diwa-dark-blue object-cover minimal:border-0" /></span> : <img src={item.src} alt="" draggable="false" className="size-19 object-contain" />}
      <b className="w-full truncate font-helvetica text-xs">{item.name.replace("Diwa ", "")}</b>
      <span className="text-xs">{item.cols} × {item.rows} {item.cols * item.rows === 1 ? "tile" : "tiles"}</span>
    </button>
  )) : <p className="col-span-full py-8 text-sm">{category === "custom" ? "Pictures you add will show up here." : "Nothing here yet."}</p>;
  const fields = asset && (
    <>
      <label>Asset name<input key={asset.name} defaultValue={asset.name} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== asset.name) updateAsset({ name }); }} className={field} /></label>
      <label>Category<select value={asset.category} onChange={(e) => updateAsset({ category: e.target.value })} className={`${field} capitalize`}>{categories.slice(1).map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      {asset.layer > 1 && <label>Display scale {Math.round((sizing ?? asset.scale) * 100)}%<input type="range" min={Math.min(0.5, Math.ceil(MIN_PIXELS * asset.scale / asset.width * 100) / 100)} max={2} step={0.01} value={sizing ?? asset.scale} onChange={(e) => setSizing(Number(e.target.value))} onPointerUp={rescale} onPointerCancel={() => setSizing(null)} onKeyUp={rescale} className="mt-1 block h-8 w-full accent-diwa-orange minimal:accent-diwa-cyan" /></label>}
      {asset.layer > 1 && <div><span className="mb-1 block">Joins with itself</span><button type="button" onClick={() => { setWarning(""); setJoining(true); }} className={`${choice} flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-white hover:bg-diwa-cyan/10 minimal:bg-diwa-dark-blue/5`}><TbMagnet size={18} />{asset.joins ? "On" : "Off"}, change</button></div>}
    </>
  );
  const newCopies = asset && asset.layer > 1 && <div><span className="mb-1 block">New copies go on</span>{switcher("New copies go on", asset.layer, (level) => updateAsset({ layer: level }))}</div>;
  const trash = object ? <button type="button" onClick={remove} aria-label="Delete this copy" className={`${pill} bg-diwa-magenta text-white`}><TbTrash size={20} /><span className="max-md:hidden">DELETE</span></button>
    : isCustom && <button type="button" onClick={() => setQuestion({ message: "Delete this picture?", description: "Every copy of it in the town will be removed too.", confirmText: "DELETE", onConfirm: removeAsset })} aria-label="Delete this picture and every copy" className={`${pill} bg-diwa-magenta text-white`}><TbTrash size={20} /><span className="max-md:hidden">DELETE PICTURE</span></button>;
  const snapButton = canSnap && <button type="button" aria-pressed={snap} aria-label="Snap" onClick={() => setSnap(!snap)} className={`${pill} ${pressedTone}`}><TbMagnet size={20} /><span className="max-md:hidden">SNAP {snap ? "ON" : "OFF"}</span></button>;
  const flipButton = placed && layer > 1 && <button type="button" aria-pressed={Boolean(object ? object.flip : turned)} aria-label="Flip" onClick={flip} className={`${pill} ${pressedTone}`}><TbFlipVertical size={20} /><span className="max-md:hidden">FLIP</span></button>;
  const pads = object && (
    <>
      {pad("Move by tile", (x, y) => run({ type: "move", id: object.id, to: { x: object.x + x, y: object.y + y } }))}
      {pad("Nudge by 1px", nudge)}
    </>
  );

  return (
    <div role="dialog" aria-label="Edit Town" className="grid-paper fixed inset-0 z-60 overflow-hidden bg-diwa-blue font-franklin [--grid-color:rgb(255_255_255/0.14)] text-diwa-dark-blue minimal:[--grid-color:rgb(255_255_255/0.32)]">
      <TownMap
        town={town}
        catalog={catalog}
        theme={theme}
        camera={camera}
        layer={layer}
        hidden={hidden}
        armed={Boolean(tool)}
        selected={selected}
        ghost={ghost}
        showGrid={grid}
        snap={snap}
        onObject={(id) => { cancel(); setSelected(id); }}
        onTile={handleTile}
        onJoin={handleJoin}
        onMove={(id, to) => { cancel(); setSelected(id); run({ type: "move", id, to }); }}
        onBlocked={setBlocked}
        onCancel={cancel}
        className={`inset-x-0 top-16.5 text-white ${asset ? "bottom-81" : "bottom-71"} [--map-width:215cqw] md:top-27.5 md:right-4 md:bottom-69 md:left-79.5 md:[--map-width:98cqw] xl:top-21 minimal:md:top-20 minimal:md:right-100 minimal:md:bottom-4 minimal:md:left-4`}
      />
      {timing && <SpeedDisplay camera={camera} town={town} animated={animated} className="top-20 right-6.5 max-md:top-35 max-md:right-auto max-md:left-3.5 minimal:md:right-104" />}
      <header className="absolute inset-x-3.5 top-3.5 z-30 flex items-center gap-2.5 md:inset-x-6.5 md:top-2 md:gap-3.5 minimal:md:top-5 minimal:md:right-104">
        <button type="button" disabled={!canUndo} onClick={undo} aria-label="Undo" className={`${pill} bg-white disabled:cursor-default disabled:bg-diwa-light-gray`}><TbArrowBackUp size={20} /><span className="max-xl:hidden">UNDO</span></button>
        <button type="button" disabled={!canRedo} onClick={redo} aria-label="Redo" className={`${pill} bg-white disabled:cursor-default disabled:bg-diwa-light-gray`}><TbArrowForwardUp size={20} /><span className="max-xl:hidden">REDO</span></button>
        <span role="status" className="flex-1 text-right text-sm text-white max-md:text-center max-md:text-xs md:max-xl:invisible minimal:md:invisible">{stored.failed ? "Save failed" : changed ? "Unsaved changes" : <>Saved<span className="max-md:hidden"> on this device</span></>}</span>
        <button type="button" onClick={save} aria-label="Save town" className={`${pill} bg-white minimal:md:hidden`}><TbDeviceFloppy size={20} /><span className="max-md:hidden">SAVE</span></button>
        <button type="button" onClick={leave} className={`${pill} bg-diwa-orange max-md:px-4 minimal:md:hidden`}><TbArrowRight size={20} className="max-md:hidden" />VIEW TOWN</button>
      </header>
      {(alert || showTips) && <p role="status" className={`taped-note absolute top-19 right-4.5 left-3.5 z-24 max-md:text-sm md:top-26 md:right-auto md:left-2/3 md:w-max md:max-w-80 md:-translate-x-1/2 xl:top-7.5 xl:left-1/2 xl:max-w-125 minimal:md:top-20 minimal:md:left-[calc(50%-12rem)] minimal:xl:top-5.5 ${alert ? "bg-diwa-magenta text-white" : "bg-white"}`}>{alert || tip}</p>}
      <aside aria-label="Town checklist" className="brutal brutal-offset-6 absolute top-26.5 left-6.5 z-20 w-69 rounded-2xl bg-wood p-2.5 pt-8 max-md:hidden minimal:hidden">
        <span aria-hidden="true" className="absolute top-2 left-1/2 z-2 grid h-9 w-30 -translate-x-1/2 place-items-center rounded-t-2xl rounded-b-md border-2 border-diwa-dark-blue bg-diwa-light-gray">
          <span className="size-3 rounded-full border-2 border-diwa-dark-blue bg-wood" />
        </span>
        <div className="max-h-[calc(100dvh-28rem)] overflow-y-auto rounded-lg border-2 border-diwa-dark-blue bg-white px-3 pt-5 pb-2.5">
          <div className="mb-1.5 flex items-center justify-between"><h2 className="font-helvetica text-xl font-bold">Layers</h2>{guideButton}</div>
          {layerRows}
          <div className="mt-1">{gridToggle}</div>
          <h3 className={heading}>MAP SIZE</h3>
          <div className="flex flex-col gap-1.5">{sizeSteps}</div>
          <h3 className={heading}>BACKUP</h3>
          {fileButtons}
        </div>
      </aside>
      <div role="group" aria-label="Layer to work on" className="brutal absolute top-37.5 right-3.5 z-22 w-14.5 overflow-hidden rounded-2xl bg-white md:hidden minimal:flex minimal:w-16 minimal:flex-col minimal:gap-0.5 minimal:p-1">
        {LAYERS.map(({ level, name }) => (
          <button key={level} type="button" aria-pressed={layer === level} onClick={() => work(level)} className="flex h-15.5 w-full cursor-pointer flex-col items-center justify-center gap-0.5 border-diwa-dark-blue font-helvetica text-xs font-bold not-last:border-b-2 aria-pressed:bg-diwa-gold minimal:h-14 minimal:rounded-xl minimal:not-last:border-b-0 minimal:aria-pressed:bg-diwa-dark-blue minimal:aria-pressed:text-white">
            <LayerIcon level={level} active={layer === level} className="w-8" />
            <span className={hidden[level] ? "opacity-75" : ""}>{name}</span>
          </button>
        ))}
      </div>
      {showArrows && <MapArrows camera={camera} town={town} className={`top-36 right-21 left-3.5 z-21 md:top-43 md:right-7 md:left-84 md:bottom-90 lg:bottom-75.5 xl:top-24 minimal:md:top-36 minimal:md:right-104 minimal:md:bottom-20 minimal:md:left-6 minimal:lg:bottom-6 minimal:xl:top-24 ${asset ? "bottom-102" : "bottom-92"} ${timing ? "[@media(min-height:48rem)]:max-md:top-68 md:max-xl:top-60 minimal:md:max-xl:top-60" : ""}`} />}
      <MapZoom camera={camera} className={`right-7 bottom-75.5 z-21 max-md:right-auto max-md:left-3.5 minimal:md:right-auto minimal:md:bottom-6 minimal:md:left-6 ${asset ? "max-md:bottom-88" : "max-md:bottom-78"}`} />
      <p className={`pointer-events-none absolute right-3.5 z-21 hidden h-9 items-center gap-2 rounded-lg border border-white/60 bg-diwa-dark-blue/60 px-3 font-helvetica text-xs font-bold tracking-widest text-white minimal:flex md:right-104 md:bottom-7 ${asset ? "max-md:bottom-89" : "max-md:bottom-79"}`}><TbHammer size={16} />BUILD MODE</p>
      <section aria-label="Add and edit" className={`absolute inset-x-0 bottom-0 z-25 flex h-71 flex-col drop-shadow-[0_-5px_0_var(--color-diwa-dark-blue)] minimal:drop-shadow-[0_-1px_3px_rgb(0_55_123/0.18)] minimal:md:hidden ${asset ? "max-md:h-85" : "max-md:h-75"}`}>
        <div aria-hidden="true" className="torn h-7 bg-white minimal:flex minimal:h-5 minimal:justify-center minimal:rounded-t-3xl minimal:pt-2.5"><span className="hidden h-1 w-10 rounded-full bg-diwa-light-gray minimal:block" /></div>
        <div className="relative -mt-px min-h-0 flex-1 bg-white md:px-7.5">
          {asset ? (
            <div className="max-md:px-3.5">
              <div className="flex items-center gap-3 max-md:gap-2.5">
                <span className="grid size-13 shrink-0 place-items-center rounded-xl border-2 border-diwa-dark-blue bg-diwa-cyan/10 md:hidden"><img src={asset.src} alt="" className="size-9 object-contain" /></span>
                <div className="min-w-0 flex-1 items-baseline gap-3 md:flex">
                  <h2 className="truncate font-helvetica text-lg font-bold md:text-xl">{asset.name}</h2>
                  <p className="text-sm text-diwa-dark-blue/75 max-md:text-xs"><span className="max-md:hidden">{asset.cols} × {asset.rows} {asset.cols * asset.rows === 1 ? "tile" : "tiles"}, </span><span className="max-md:inline-block max-md:first-letter:uppercase">{object ? `column ${object.x + 1}, row ${object.y + 1}` : "changes every copy"}</span></p>
                </div>
                <span className="flex gap-3 max-md:hidden">{object && flipButton}{snapButton}</span>
                {trash}
                <button type="button" onClick={cancel} aria-label="Done" className={`${pill} bg-diwa-orange`}><TbCheck size={20} /><span className="max-md:hidden">DONE</span></button>
              </div>
              {object && (
                <div className="mt-3 flex items-center gap-2 md:hidden">
                  {[["Move", true] as const, ["Details", false] as const].map(([label, value]) => <button key={label} type="button" aria-pressed={moving === value} onClick={() => setMoving(value)} className={`${choice} h-9.5 flex-1 rounded-full ${pressedTone}`}>{label}</button>)}
                  {flipButton}
                  {snapButton}
                </div>
              )}
              <div className="mt-2.5 flex items-start gap-6">
                <span className="grid size-30 shrink-0 place-items-center rounded-xl border-2 border-diwa-dark-blue bg-diwa-cyan/10 max-lg:hidden"><img src={asset.src} alt="" className="size-26 object-contain" /></span>
                <div key={assetId} className={`grid flex-1 grid-cols-3 gap-x-4.5 gap-y-2 text-sm max-md:grid-cols-2 max-md:gap-x-3 ${object && moving ? "max-md:hidden" : ""}`}>
                  {fields}
                  {object && <div className="max-md:hidden"><span className="mb-1 block">This copy is on</span>{copyLayer}</div>}
                  {newCopies}
                </div>
                {object && (
                  <div className={`max-md:w-full ${moving ? "" : "max-md:hidden"}`}>
                    <div className="flex gap-5.5 max-md:justify-between">{pads}</div>
                    <div className="mt-2.5 flex items-center gap-3 text-sm md:hidden">This copy is on<div className="flex-1">{copyLayer}</div></div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="mx-3.5 mb-2 flex items-end border-b-2 border-diwa-dark-blue/20 md:hidden minimal:border-b minimal:border-diwa-dark-blue/10">
                <div role="tablist" className="flex flex-1 gap-6">
                {tabs.map(([id, label, Icon]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { cancel(); setTab(id); }} className="-mb-0.5 flex h-11 cursor-pointer items-center gap-1.5 border-b-4 border-transparent font-helvetica text-sm font-bold aria-selected:border-diwa-gold minimal:-mb-px minimal:border-b-3 minimal:aria-selected:border-diwa-cyan"><Icon size={19} className="minimal:hidden" />{label}</button>)}
                </div>
                {picker("mb-1.5 px-2.5!")}
              </div>
              <div className={tab === "add" ? "" : "max-md:hidden"}>
                <div className={`flex items-center gap-2.5 max-md:min-h-12 max-md:gap-2 max-md:overflow-x-auto max-md:px-3.5 max-md:pb-1 max-md:scrollbar-none ${tool ? "" : "max-md:hidden"}`}>
                  <h2 className="mr-2 flex flex-1 items-center gap-2.5 font-helvetica text-xl font-bold whitespace-nowrap max-md:hidden"><LayerIcon level={layer} />{armed ? `${layer === 1 ? "Painting" : "Placing"} ${armed.name}` : `Add to Layer ${layer}`}</h2>
                  {tool ? (
                    <>
                      {layer > 1 && <span className="text-sm whitespace-nowrap max-md:hidden">Nudge by 1px</span>}
                      {layer > 1 && <span className="flex gap-1.5 max-md:hidden">{arrows.map(([way, Icon, x, y]) => <button key={way} type="button" onClick={() => nudge(x, y)} aria-label={`Nudge ${way} by 1px`} className={square}><Icon size={18} /></button>)}</span>}
                      {flipButton}
                      {snapButton}
                      <span className="flex-1 md:hidden" />
                      {(layer > 1 || tool.startsWith("custom-")) && <button type="button" onClick={() => { setDetailed(true); setMoving(false); }} aria-label="Asset details" className={`${pill} bg-white`}><TbAdjustmentsHorizontal size={20} /><span className="max-md:hidden">DETAILS</span></button>}
                      <button type="button" onClick={cancel} className={`${pill} bg-diwa-orange`}><TbX size={20} className="max-md:hidden" />STOP</button>
                    </>
                  ) : picker("max-md:hidden")}
                </div>
                <div className={`flex items-center gap-2.5 max-md:min-h-12 max-md:gap-2 max-md:overflow-x-auto max-md:px-3.5 max-md:pb-1 max-md:scrollbar-none md:mt-1.5 ${tool ? "max-md:hidden" : ""}`}>{chips}</div>
                <div onWheel={(e) => { e.currentTarget.scrollLeft += e.deltaY; }} className="scrollbar-chunky mt-1.5 flex gap-2.5 overflow-x-auto px-0.5 pb-2 max-md:px-3.5">
                  {cards}
                </div>
              </div>
              <div className="md:hidden">
                {tab === "map" && (
                  <div className="flex max-h-60 flex-col gap-2.5 overflow-y-auto px-3.5 pt-1 pb-3">
                    {layerRows}
                    <div className="flex flex-col gap-2.5 border-t-2 border-dashed border-diwa-dark-blue/35 px-1 pt-2">{sizeSteps}{gridToggle}</div>
                    <div className="border-t-2 border-dashed border-diwa-dark-blue/35 pt-2.5">{fileButtons}</div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>
      {theme === "minimalist" && (
        <aside aria-label="Builder" className="absolute inset-y-0 right-0 z-30 flex w-96 flex-col bg-white max-md:hidden">
          <div className="flex items-center gap-2 border-b border-diwa-dark-blue/10 px-4 py-4">
            <span role="status" className="flex flex-1 items-center gap-1.5 text-sm whitespace-nowrap text-diwa-dark-blue/70"><span aria-hidden="true" className={`size-2 rounded-full ${status === "Saved" ? "bg-diwa-green" : "bg-diwa-orange"}`} />{status}</span>
            <button type="button" onClick={save} className={`${pill} bg-diwa-dark-blue/5`}><TbDeviceFloppy size={20} />SAVE</button>
            <button type="button" onClick={leave} className={`${pill} bg-diwa-orange`}>VIEW TOWN</button>
          </div>
          {asset ? (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                <button type="button" onClick={cancel} className="flex min-h-9 cursor-pointer items-center gap-1.5 text-sm text-diwa-dark-blue/70 hover:text-diwa-dark-blue"><TbArrowLeft size={16} />Back to adding</button>
                <div className="mt-2 flex items-center gap-3">
                  <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-diwa-dark-blue/5"><img src={asset.src} alt="" className="size-12 object-contain" /></span>
                  <div className="min-w-0">
                    <h2 className="truncate font-helvetica text-xl font-bold">{asset.name}</h2>
                    <p className="text-sm text-diwa-dark-blue/70">{asset.cols} × {asset.rows} {asset.cols * asset.rows === 1 ? "tile" : "tiles"}, {object ? `column ${object.x + 1}, row ${object.y + 1}` : "changes every copy"}</p>
                  </div>
                </div>
                <div key={assetId} className="mt-4 flex flex-col gap-3 text-sm">
                  {fields}
                  {object && <div><span className="mb-1 block">This copy is on</span>{copyLayer}</div>}
                  {newCopies}
                </div>
                {object && <div className="mt-4 flex gap-6">{pads}</div>}
                {object && <div className="mt-4 flex gap-2 *:flex-1">{flipButton}{snapButton}</div>}
              </div>
              <div className="flex gap-2.5 border-t border-diwa-dark-blue/10 p-4 *:flex-1">
                {trash}
                <button type="button" onClick={cancel} className={`${pill} bg-diwa-dark-blue text-white`}><TbCheck size={20} />DONE</button>
              </div>
            </>
          ) : (
            <>
              <div className="px-5 pt-4">
                <div className="mb-2 flex items-center justify-between font-helvetica text-xs font-bold tracking-widest text-diwa-dark-blue/70">WORKING ON{guideButton}</div>
                <div className="grid grid-cols-3 gap-2">
                  {LAYERS.toReversed().map(({ level, name }) => (
                    <div key={level} className="flex flex-col items-center">
                      <button type="button" aria-pressed={layer === level} onClick={() => work(level)} className="flex h-16 w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl bg-diwa-dark-blue/5 font-helvetica text-xs font-bold hover:bg-diwa-cyan/15 aria-pressed:bg-diwa-dark-blue aria-pressed:text-white"><LayerIcon level={level} active={layer === level} className="w-7" />{level} {name}</button>
                      <button type="button" onClick={() => toggleLayer(level)} aria-label={`${hidden[level] ? "Show" : "Hide"} layer ${level}`} className="mt-0.5 flex h-8 cursor-pointer items-center gap-1 rounded-full px-2 text-xs text-diwa-dark-blue/70 hover:bg-diwa-cyan/10">{hidden[level] ? <TbEyeOff size={15} /> : <TbEye size={15} />}{hidden[level] ? "Hidden" : "Shown"}</button>
                    </div>
                  ))}
                </div>
              </div>
              <div role="tablist" className="mt-2 flex gap-6 border-b border-diwa-dark-blue/10 px-5">
                {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { cancel(); setTab(id); }} className="-mb-px h-11 cursor-pointer border-b-3 border-transparent font-helvetica text-sm font-bold aria-selected:border-diwa-cyan">{label}</button>)}
              </div>
              {tab === "add" ? (
                <>
                  <div className="flex flex-wrap gap-2 px-5 pt-3">{chips}</div>
                  <div className="mt-3 grid min-h-0 flex-1 auto-rows-max grid-cols-3 gap-2 overflow-y-auto px-5 pb-4 *:w-auto">{cards}</div>
                  <div className="border-t border-diwa-dark-blue/10 p-4">
                    {armed ? (
                      <div className="flex flex-col gap-2.5 rounded-xl bg-diwa-cyan/10 p-3">
                        <div className="flex items-center gap-2">
                          <p className="min-w-0 flex-1 truncate font-helvetica text-sm font-bold">{layer === 1 ? "Painting" : "Placing"} {armed.name}</p>
                          {(layer > 1 || tool?.startsWith("custom-")) && <button type="button" onClick={() => { setDetailed(true); setMoving(false); }} aria-label="Asset details" className={square}><TbAdjustmentsHorizontal size={18} /></button>}
                          <button type="button" onClick={cancel} className={`${pill} bg-diwa-orange`}><TbX size={18} />STOP</button>
                        </div>
                        {layer > 1 && <div className="flex gap-2 *:flex-1">{flipButton}{snapButton}</div>}
                        {layer > 1 && <div className="flex items-center gap-1.5 text-sm"><span className="flex-1">Nudge by 1px</span>{arrows.map(([way, Icon, x, y]) => <button key={way} type="button" onClick={() => nudge(x, y)} aria-label={`Nudge ${way} by 1px`} className={square}><Icon size={18} /></button>)}</div>}
                      </div>
                    ) : picker("w-full")}
                  </div>
                </>
              ) : (
                <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-5 py-4">
                  {gridToggle}
                  <h3 className={heading}>MAP SIZE</h3>
                  {sizeSteps}
                  <h3 className={heading}>BACKUP</h3>
                  {fileButtons}
                </div>
              )}
            </>
          )}
        </aside>
      )}
      {guiding && <LayersGuide town={town} theme={theme} onClose={() => setGuiding(false)} />}
      {file && <AddPicture key={`${file.name}${file.lastModified}${file.size}`} file={file} layer={layer} theme={theme} onChoose={setFile} onAdd={addAsset} onClose={() => setFile(null)} />}
      {joining && asset && assetId && <JoinSettings key={assetId} picture={assetOf(catalog, assetId, { [assetId]: { ...custom?.[assetId], scale: 1 } })} theme={theme} problem={warning} onSave={(patch) => { if (run({ type: "setPicture", code: assetId, patch })) setJoining(false); }} onClose={() => setJoining(false)} />}
      <ConfirmModal
        open={Boolean(question)}
        message={question?.message ?? ""}
        description={question?.description ?? ""}
        confirmText={question?.confirmText}
        cancelText={question?.cancelText ?? "KEEP IT"}
        onConfirm={() => { question?.onConfirm(); setQuestion(null); }}
        onCancel={() => setQuestion(null)}
      />
    </div>
  )
}