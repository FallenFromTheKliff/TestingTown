import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { TbAdjustmentsHorizontal, TbArrowBackUp, TbArrowDown, TbArrowForwardUp, TbArrowLeft, TbArrowRight, TbArrowUp, TbCheck, TbDeviceFloppy, TbDownload, TbEye, TbEyeOff, TbGrid4X4, TbHammer, TbMinus, TbPhotoPlus, TbPlus, TbRefresh, TbTrash, TbUpload, TbX } from "react-icons/tb";

import { ASSET_IDS, LAYERS, assetOf, blockedBy, createTown, homeView, paintTile, readTown, resizeTown, saveTown, tileOf, type Asset, type Placement, type Theme, type Town } from "../../data/townData";
import { pressedTone, townStyles } from "../../utils/styles";
import useUnsavedGuard from "../../hooks/useUnsavedGuard";

import ConfirmModal from "../ui/ConfirmModal";
import AddPicture from "./AddPicture";
import LayerIcon from "./LayerIcon";
import LayersGuide from "./LayersGuide";
import MapZoom from "./MapZoom";
import TownMap from "./TownMap";

const arrows = [["up", TbArrowUp, 0, -1, "col-start-2"], ["left", TbArrowLeft, -1, 0, "col-start-1 row-start-2"], ["down", TbArrowDown, 0, 1, "row-start-2"], ["right", TbArrowRight, 1, 0, "row-start-2"]] as const;
const tabs = [["add", "Add", TbPlus], ["map", "Map & Backup", TbGrid4X4]] as const;
const { pill, square, choice, fileButton, field, heading } = townStyles;
const act = window.matchMedia("(pointer: coarse)").matches ? "Tap" : "Click";
const clamp = (value: number) => Math.max(-32, Math.min(32, value));

interface Question { message: string; description: string; confirmText: string; cancelText?: string; onConfirm: () => void };

interface TownBuilderProps {
  town: Town;
  theme: Theme;
  onChange: (town: Town) => void;
  onClose: () => void;
}

export default function TownBuilder({ town, theme, onChange, onClose }: TownBuilderProps) {
  const [history, setHistory] = useState<{ past: Town[]; future: Town[] }>({ past: [], future: [] });
  const [stored, setStored] = useState({ town, failed: false });
  const [layer, setLayer] = useState(2);
  const [hidden, setHidden] = useState<Record<number, boolean>>({});
  const [grid, setGrid] = useState(false);
  const [view, setView] = useState(homeView);
  const [tool, setTool] = useState<string | null>(null);
  const [detailed, setDetailed] = useState(false);
  const [offset, setOffset] = useState({ dx: 0, dy: 0 });
  const [selected, setSelected] = useState<string | null>(null);
  const [category, setCategory] = useState("all");
  const [tab, setTab] = useState<typeof tabs[number][0]>("add");
  const [moving, setMoving] = useState(true);
  const [warning, setWarning] = useState("");
  const [blocked, setBlocked] = useState("");
  const [guiding, setGuiding] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const storedText = useMemo(() => JSON.stringify(stored.town), [stored.town]);
  const changed = useMemo(() => JSON.stringify(town) !== storedText, [town, storedText]);
  useUnsavedGuard(changed);
  const { cols, rows, custom, objects } = town;
  const object = objects.find(({ id }) => id === selected);
  const assetId = object?.asset ?? (detailed ? tool : null);
  const asset = assetId ? assetOf(assetId, custom) : null;
  const armed = tool ? assetOf(tool, custom) : null;
  const isCustom = assetId?.startsWith("custom-");
  const alert = blocked || warning;
  const categories = ["all", ...(layer === 1 ? ["tiles", "roads"] : ["buildings", "decoration", "characters"]), "custom"];
  const choices = [...ASSET_IDS, ...Object.keys(custom ?? {}).filter((id) => id.startsWith("custom-"))]
    .map((id) => ({ id, ...assetOf(id, custom) }))
    .filter((item) => (layer === 1) === (item.layer === 1) && (category === "all" || (category === "custom" ? item.id.startsWith("custom-") : item.category === category)))
    .toSorted((a, b) => Number(b.layer === layer) - Number(a.layer === layer));
  const tip = object && asset ? `Drag ${asset.name} to move it, or use the arrows`
    : armed ? armed.layer === 1 ? `${act} tiles to paint ${armed.name.toLowerCase()}` : `${act} a free tile to place ${armed.name}`
    : layer === 1 ? "Pick a ground tile below, then paint the map" : `Pick something to add to Layer\u00A0${layer}, or ${act.toLowerCase()} an item to edit it`;

  const save = () => saveTown(town).then(() => setStored({ town, failed: false }), () => setStored({ town, failed: true }));
  const leave = () => changed ? setQuestion({ message: "Leave without saving?", description: "The changes you made since your last save will be lost.", confirmText: "LEAVE", cancelText: "STAY", onConfirm: () => { onChange(stored.town); onClose(); } }) : onClose();
  const cancel = () => {
    setTool(null);
    setSelected(null);
    setDetailed(false);
    setOffset({ dx: 0, dy: 0 });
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

  const commit = (next: Town) => {
    setHistory({ past: [...history.past, town].slice(-30), future: [] });
    onChange(next);
  };
  const undo = () => {
    const last = history.past.at(-1);
    if (!last) return;
    setHistory({ past: history.past.slice(0, -1), future: [town, ...history.future] });
    onChange(last);
  };
  const redo = () => {
    const [next, ...future] = history.future;
    if (!next) return;
    setHistory({ past: [...history.past, town], future });
    onChange(next);
  };

  const update = (id: string, patch: Partial<Placement>) => {
    const current = objects.find((item) => item.id === id);
    if (!current) return false;
    const next = { ...current, ...patch };
    const reason = blockedBy(town, next);
    if (reason) setWarning(reason);
    else commit({ ...town, objects: objects.map((item) => item.id === id ? next : item) });
    return !reason;
  };
  const remove = () => {
    if (!object) return;
    commit({ ...town, objects: objects.filter(({ id }) => id !== object.id) });
    cancel();
  };
  const arm = (id: string) => {
    work(assetOf(id, custom).layer);
    if (tool !== id) setTool(id);
  };
  const handleTile = (x: number, y: number) => {
    if (!tool) return cancel();
    const next = { id: crypto.randomUUID(), asset: tool, x, y, layer, ...offset };
    const reason = blockedBy(town, next);
    if (reason) setWarning(reason);
    else commit(layer === 1 ? paintTile(town, tool, x, y) : { ...town, objects: [...objects, next] });
  };
  const resize = (x: number, y: number) => {
    const next = resizeTown(town, cols + x, rows + y);
    if (typeof next === "string") setWarning(next);
    else commit(next);
  };

  const updateAsset = (patch: Partial<Asset>) => {
    if (!assetId) return;
    const next = { ...town, custom: { ...custom, [assetId]: { ...custom?.[assetId], ...patch } } };
    if (objects.every((item) => item.asset !== assetId || !blockedBy(next, item))) commit(next);
    else setWarning("That size does not fit the placed copies");
  };
  const rescale = (value: string) => { if (Number(value) !== asset?.scale) updateAsset({ scale: Number(value) }); };
  const removeAsset = () => {
    const pictures = { ...custom };
    if (assetId) delete pictures[assetId];
    commit({ ...town, custom: pictures, objects: objects.filter((item) => item.asset !== assetId), tiles: Object.fromEntries(Object.entries(town.tiles).filter(([, tile]) => tile !== assetId)) });
    cancel();
  };
  const addAsset = (next: Asset) => {
    const id = `custom-${crypto.randomUUID()}`;
    commit({ ...town, custom: { ...custom, [id]: next } });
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
    const next = readTown(await backup.text());
    if (!next) return setWarning("That file is not a backup of this town");
    setQuestion({ message: "Replace this town?", description: "The backup you chose will take the place of the town you see now.", confirmText: "REPLACE", onConfirm: () => { commit(next); cancel(); } });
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
      if (guiding || file || question || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
        e.preventDefault();
        if (key === "y" || e.shiftKey) redo();
        else undo();
      } else if (e.key === "Escape") cancel();
      else if (e.key === "Delete" || e.key === "Backspace") remove();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  const nudge = (x: number, y: number) => {
    if (object) update(object.id, { dx: clamp((object.dx ?? 0) + x), dy: clamp((object.dy ?? 0) + y) });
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
  const copyLayer = object && switcher("This copy is on", object.layer, (level) => { if (level !== object.layer && update(object.id, { layer: level })) { setLayer(level); setHidden({ ...hidden, [level]: false }); } });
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
      <button type="button" onClick={() => setQuestion({ message: "Reset the town?", description: "Every item goes back to the starting layout. Pictures you added stay in your assets.", confirmText: "RESET", onConfirm: () => { commit({ ...createTown(), custom }); cancel(); } })} className={`${fileButton} col-span-2`}><TbRefresh size={17} />Reset to the starting town</button>
    </div>
  );

  const status = stored.failed ? "Save failed" : changed ? "Unsaved changes" : "Saved";
  const picker = (className: string) => <label className={`${pill} bg-diwa-orange ${className}`}><TbPhotoPlus size={20} /><span className="max-md:sr-only">ADD PICTURE</span><input type="file" accept="image/svg+xml,image/png" onChange={choosePicture} className="sr-only" /></label>;
  const chips = categories.map((item) => <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)} className={`${choice} min-h-9.5 shrink-0 rounded-full px-4 capitalize md:order-2 ${pressedTone}`}>{item}</button>);
  const cards = choices.length ? choices.map((item) => (
    <button key={item.id} type="button" aria-pressed={tool === item.id} onClick={() => arm(item.id)} className={townStyles.assetCard}>
      {item.layer === 1 ? <span className="grid size-19 scale-y-50 place-items-center"><img src={tileOf(item.id, theme, custom)} alt="" draggable="false" className="size-13 rotate-45 border-2 border-diwa-dark-blue object-cover minimal:border-0" /></span> : <img src={item.src} alt="" draggable="false" className="size-19 object-contain" />}
      <b className="w-full truncate font-helvetica text-xs">{item.name.replace("Diwa ", "")}</b>
      <span className="text-xs">{item.cols} × {item.rows} {item.cols * item.rows === 1 ? "tile" : "tiles"}</span>
    </button>
  )) : <p className="col-span-full py-8 text-sm">{category === "custom" ? "Pictures you add will show up here." : "Nothing here yet."}</p>;
  const fields = asset && (
    <>
      <label>Asset name<input key={asset.name} defaultValue={asset.name} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== asset.name) updateAsset({ name }); }} className={field} /></label>
      <label>Category<select value={asset.category} onChange={(e) => updateAsset({ category: e.target.value })} className={`${field} capitalize`}>{categories.slice(1).map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      {asset.layer > 1 && <label>Display scale {Math.round(asset.scale * 100)}%<input key={asset.scale} type="range" min={0.5} max={2} step={0.05} defaultValue={asset.scale} onPointerUp={(e) => rescale(e.currentTarget.value)} onKeyUp={(e) => rescale(e.currentTarget.value)} className="mt-1 block h-8 w-full accent-diwa-orange minimal:accent-diwa-cyan" /></label>}
    </>
  );
  const newCopies = asset && asset.layer > 1 && <div><span className="mb-1 block">New copies go on</span>{switcher("New copies go on", asset.layer, (level) => updateAsset({ layer: level }))}</div>;
  const trash = object ? <button type="button" onClick={remove} aria-label="Delete this copy" className={`${pill} bg-diwa-magenta text-white`}><TbTrash size={20} /><span className="max-md:hidden">DELETE</span></button>
    : isCustom && <button type="button" onClick={() => setQuestion({ message: "Delete this picture?", description: "Every copy of it in the town will be removed too.", confirmText: "DELETE", onConfirm: removeAsset })} aria-label="Delete this picture and every copy" className={`${pill} bg-diwa-magenta text-white`}><TbTrash size={20} /><span className="max-md:hidden">DELETE PICTURE</span></button>;
  const pads = object && (
    <>
      {pad("Move by tile", (x, y) => update(object.id, { x: object.x + x, y: object.y + y }))}
      {pad("Nudge by 1px", nudge)}
    </>
  );

  return (
    <div role="dialog" aria-label="Edit Town" className="grid-paper fixed inset-0 z-60 overflow-hidden bg-diwa-blue font-franklin [--grid-color:rgb(255_255_255/0.14)] text-diwa-dark-blue minimal:[--grid-color:rgb(255_255_255/0.32)]">
      <TownMap
        town={town}
        theme={theme}
        view={view}
        onView={setView}
        layer={layer}
        hidden={hidden}
        armed={Boolean(tool)}
        selected={selected}
        ghost={tool ? { asset: tool, layer, ...offset } : null}
        grid={grid}
        onObject={(id) => { cancel(); setSelected(id); }}
        onTile={handleTile}
        onMove={(id, x, y) => { cancel(); setSelected(id); update(id, { x, y }); }}
        onBlocked={setBlocked}
        onCancel={cancel}
        className={`inset-x-0 top-16.5 text-white ${asset ? "bottom-81" : "bottom-71"} [--map-width:215cqw] md:top-27.5 md:right-4 md:bottom-69 md:left-79.5 md:[--map-width:98cqw] xl:top-21 minimal:md:top-20 minimal:md:right-100 minimal:md:bottom-4 minimal:md:left-4`}
      />
      <header className="absolute inset-x-3.5 top-3.5 z-30 flex items-center gap-2.5 md:inset-x-6.5 md:top-2 md:gap-3.5 minimal:md:top-5 minimal:md:right-104">
        <button type="button" disabled={!history.past.length} onClick={undo} aria-label="Undo" className={`${pill} bg-white disabled:cursor-default disabled:bg-diwa-light-gray`}><TbArrowBackUp size={20} /><span className="max-xl:hidden">UNDO</span></button>
        <button type="button" disabled={!history.future.length} onClick={redo} aria-label="Redo" className={`${pill} bg-white disabled:cursor-default disabled:bg-diwa-light-gray`}><TbArrowForwardUp size={20} /><span className="max-xl:hidden">REDO</span></button>
        <span role="status" className="flex-1 text-right text-sm text-white max-md:text-center max-md:text-xs md:max-xl:invisible minimal:md:invisible">{stored.failed ? "Save failed" : changed ? "Unsaved changes" : <>Saved<span className="max-md:hidden"> on this device</span></>}</span>
        <button type="button" onClick={save} aria-label="Save town" className={`${pill} bg-white minimal:md:hidden`}><TbDeviceFloppy size={20} /><span className="max-md:hidden">SAVE</span></button>
        <button type="button" onClick={leave} className={`${pill} bg-diwa-orange max-md:px-4 minimal:md:hidden`}><TbArrowRight size={20} className="max-md:hidden" />VIEW TOWN</button>
      </header>
      <p role="status" className={`taped-note absolute top-19 right-4.5 left-3.5 z-24 max-md:text-sm md:top-26 md:right-auto md:left-2/3 md:w-max md:max-w-80 md:-translate-x-1/2 xl:top-7.5 xl:left-1/2 xl:max-w-125 minimal:md:top-20 minimal:md:left-[calc(50%-12rem)] minimal:xl:top-5.5 ${alert ? "bg-diwa-magenta text-white" : "bg-white"}`}>{alert || tip}</p>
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
      <MapZoom view={view} onView={setView} className={`right-7 bottom-75.5 z-21 max-md:right-auto max-md:left-3.5 minimal:md:right-auto minimal:md:bottom-6 minimal:md:left-6 ${asset ? "max-md:bottom-88" : "max-md:bottom-78"}`} />
      <p className={`pointer-events-none absolute right-3.5 z-21 hidden h-9 items-center gap-2 rounded-lg border border-white/60 bg-diwa-dark-blue/60 px-3 font-helvetica text-xs font-bold tracking-widest text-white minimal:flex md:right-104 md:bottom-7 ${asset ? "max-md:bottom-89" : "max-md:bottom-79"}`}><TbHammer size={16} />BUILD MODE</p>
      <section aria-label="Add and edit" className={`absolute inset-x-0 bottom-0 z-25 flex h-71 flex-col drop-shadow-[0_-5px_0_var(--color-diwa-dark-blue)] minimal:drop-shadow-[0_-1px_3px_rgb(0_55_123/0.18)] minimal:md:hidden ${asset ? "max-md:h-85" : "max-md:h-75"}`}>
        <div aria-hidden="true" className="torn h-7 bg-white minimal:flex minimal:h-5 minimal:justify-center minimal:rounded-t-3xl minimal:pt-2.5"><span className="hidden h-1 w-10 rounded-full bg-diwa-light-gray minimal:block" /></div>
        <div className="-mt-px min-h-0 flex-1 bg-white md:px-7.5">
          {asset ? (
            <div className="max-md:px-3.5">
              <div className="flex items-center gap-3 max-md:gap-2.5">
                <span className="grid size-13 shrink-0 place-items-center rounded-xl border-2 border-diwa-dark-blue bg-diwa-cyan/10 md:hidden"><img src={asset.src} alt="" className="size-9 object-contain" /></span>
                <div className="min-w-0 flex-1 items-baseline gap-3 md:flex">
                  <h2 className="truncate font-helvetica text-lg font-bold md:text-xl">{asset.name}</h2>
                  <p className="text-sm text-diwa-dark-blue/75 max-md:text-xs"><span className="max-md:hidden">{asset.cols} × {asset.rows} {asset.cols * asset.rows === 1 ? "tile" : "tiles"}, </span><span className="max-md:inline-block max-md:first-letter:uppercase">{object ? `column ${object.x + 1}, row ${object.y + 1}` : "changes every copy"}</span></p>
                </div>
                {trash}
                <button type="button" onClick={cancel} aria-label="Done" className={`${pill} bg-diwa-orange`}><TbCheck size={20} /><span className="max-md:hidden">DONE</span></button>
              </div>
              {object && (
                <div className="mt-3 flex gap-2 md:hidden">
                  {[["Move", true] as const, ["Details", false] as const].map(([label, value]) => <button key={label} type="button" aria-pressed={moving === value} onClick={() => setMoving(value)} className={`${choice} h-9.5 flex-1 rounded-full ${pressedTone}`}>{label}</button>)}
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
                <div className="flex items-center gap-2.5 max-md:gap-2 max-md:overflow-x-auto max-md:px-3.5 max-md:pb-1 max-md:scrollbar-none md:flex-wrap md:gap-y-1.5">
                  <h2 className={`mr-2 flex items-center gap-2.5 font-helvetica text-xl font-bold whitespace-nowrap max-md:hidden ${tool ? "" : "flex-1"}`}><LayerIcon level={layer} />{armed ? `${layer === 1 ? "Painting" : "Placing"} ${armed.name}` : `Add to Layer ${layer}`}</h2>
                  {tool ? (
                    <>
                      <span className="flex-1 max-md:order-2" />
                      {layer > 1 && (
                        <>
                          <span className="text-sm whitespace-nowrap max-md:hidden">Nudge by 1px</span>
                          <span className="flex gap-1.5">{arrows.map(([way, Icon, x, y]) => <button key={way} type="button" onClick={() => nudge(x, y)} aria-label={`Nudge ${way} by 1px`} className={square}><Icon size={18} /></button>)}</span>
                        </>
                      )}
                      {(layer > 1 || tool.startsWith("custom-")) && <button type="button" onClick={() => { setDetailed(true); setMoving(false); }} aria-label="Asset details" className={`${pill} bg-white max-md:order-3`}><TbAdjustmentsHorizontal size={20} /><span className="max-md:hidden">DETAILS</span></button>}
                      <button type="button" onClick={cancel} className={`${pill} bg-diwa-orange max-md:order-4`}><TbX size={20} className="max-md:hidden" />STOP</button>
                    </>
                  ) : (
                    <>
                      {chips}
                      <span className="order-1 basis-full max-md:hidden" />
                      {picker("max-md:hidden")}
                    </>
                  )}
                </div>
                <div className="scrollbar-chunky mt-1.5 flex gap-2.5 overflow-x-auto px-0.5 pb-2 max-md:px-3.5">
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
      <aside aria-label="Builder" className="absolute inset-y-0 right-0 z-30 hidden w-96 flex-col bg-white minimal:md:flex">
        <div className="flex items-center gap-2 border-b border-diwa-dark-blue/10 px-5 py-4">
          <span role="status" className="flex flex-1 items-center gap-1.5 text-sm whitespace-nowrap text-diwa-dark-blue/70"><span aria-hidden="true" className={`size-2 rounded-full ${status === "Saved" ? "bg-diwa-green" : "bg-diwa-orange"}`} />{status}</span>
          <button type="button" onClick={save} className={`${pill} bg-diwa-dark-blue/5`}><TbDeviceFloppy size={20} />SAVE</button>
          <button type="button" onClick={leave} className={`${pill} bg-diwa-orange`}><TbArrowRight size={20} />VIEW TOWN</button>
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
                {armed ? (
                  <div className="mx-5 mt-3 flex flex-col gap-2.5 rounded-xl bg-diwa-cyan/10 p-3">
                    <div className="flex items-center gap-2">
                      <p className="min-w-0 flex-1 truncate font-helvetica text-sm font-bold">{layer === 1 ? "Painting" : "Placing"} {armed.name}</p>
                      {(layer > 1 || tool?.startsWith("custom-")) && <button type="button" onClick={() => { setDetailed(true); setMoving(false); }} aria-label="Asset details" className={square}><TbAdjustmentsHorizontal size={18} /></button>}
                      <button type="button" onClick={cancel} className={`${pill} bg-diwa-orange`}><TbX size={18} />STOP</button>
                    </div>
                    {layer > 1 && <div className="flex items-center gap-1.5 text-sm"><span className="flex-1">Nudge by 1px</span>{arrows.map(([way, Icon, x, y]) => <button key={way} type="button" onClick={() => nudge(x, y)} aria-label={`Nudge ${way} by 1px`} className={square}><Icon size={18} /></button>)}</div>}
                  </div>
                ) : <div className="flex flex-wrap gap-2 px-5 pt-3">{chips}</div>}
                <div className="mt-3 grid min-h-0 flex-1 auto-rows-max grid-cols-3 gap-2 overflow-y-auto px-5 pb-4 *:w-auto">{cards}</div>
                <div className="border-t border-diwa-dark-blue/10 p-4">{picker("w-full")}</div>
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
      {guiding && <LayersGuide town={town} theme={theme} onClose={() => setGuiding(false)} />}
      {file && <AddPicture key={`${file.name}${file.lastModified}${file.size}`} file={file} layer={layer} onChoose={setFile} onAdd={addAsset} onClose={() => setFile(null)} />}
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