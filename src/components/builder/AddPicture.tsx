import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { TbAlertTriangle, TbPhotoPlus, TbPlus, TbX } from "react-icons/tb";

import { LAYERS, type Asset, type Theme } from "../../engine/contract/bundle";
import { adjustedSize, joiningSize, type JoinShape } from "../../engine/grid/joining";
import {
  fitToMap,
  inspectPicture,
  openPicture,
  readPicture,
  redraw,
  shrinkPicture,
  sizeOf,
  type Art
} from "../../engine/renderer/picture";
import { townStyles } from "../../utils/styles";

import JoinFields from "./JoinFields";

import type { Builder } from "../../hooks/useBuilder";

const { pill, field } = townStyles;

const PictureInput = ({ onChange }: { onChange: (e: ChangeEvent<HTMLInputElement>) => void }) => (
  <input
    type="file"
    accept="image/svg+xml,image/png"
    onClick={(e) => {
      e.currentTarget.value = "";
    }}
    onChange={onChange}
    className="sr-only"
  />
);

interface Picture {
  image: HTMLImageElement;
  width: number;
  height: number;
  art: Art;
}

export function AddPictureButton({ builder, className }: { builder: Builder; className: string }) {
  const { setFile, setWarning } = builder;

  const choosePicture = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.files?.[0];
    if (next)
      readPicture(next).then(setFile, () => setWarning("That file could not be read. Save it to this device, then choose it again"));
  };

  return (
    <label className={`${pill} bg-diwa-orange ${className}`}>
      <TbPhotoPlus size={20} />
      <span className="max-md:sr-only">ADD PICTURE</span>
      <PictureInput onChange={choosePicture} />
    </label>
  )
}

interface AddPictureProps {
  file: File;
  layer: number;
  theme: Theme;
  onChoose: (file: File) => void;
  onAdd: (asset: Asset) => void;
  onClose: () => void;
}

export default function AddPicture({ file, layer, theme, onChoose, onAdd, onClose }: AddPictureProps) {
  const [picture, setPicture] = useState<Picture | null>(null);
  const [broken, setBroken] = useState(false);
  const [name, setName] = useState(file.name.replace(/\.\w+$/, ""));
  const [level, setLevel] = useState(layer);
  const [category, setCategory] = useState("");
  const [joins, setJoins] = useState(false);
  const [shape, setShape] = useState<JoinShape>({ tiles: 2, turned: false, grow: 0, push: 0 });
  const categories = level === 1 ? ["tiles", "roads"] : ["decoration", "buildings", "characters"];
  const fit = picture ? Math.min(1, 192 / picture.width) : 1;
  const size =
    picture && level > 1
      ? { width: Math.round(picture.width * fit), height: Math.round(picture.height * fit) }
      : { width: 64, height: 64 };
  const cols = picture && level > 1 ? (picture.art.width * fit) / 64 : 1;
  const rows = picture && level > 1 ? Math.min(cols, (picture.art.height * fit) / 64) : 1;
  const { tiles, turned } = shape;
  const details = { name: name.trim() || "Picture", category: category || categories[0], layer: level };
  const fence = useMemo(() => {
    if (!picture || !joins) return null;
    const { image, art } = fitToMap(picture.image) ?? picture;
    const drawn = joiningSize(art, tiles);
    return { ...drawn, src: redraw(image, art, drawn.width * 2, drawn.height * 2, turned).toDataURL("image/png") };
  }, [picture, joins, tiles, turned]);
  const joined =
    fence && level > 1
      ? {
          ...details,
          joins: true,
          src: fence.src,
          ...adjustedSize({ width: fence.width, height: fence.height, cols: fence.cols, rows: fence.rows, base: fence.base }, shape)
        }
      : null;
  const [wide, deep] = [Math.ceil(joined?.cols ?? cols), Math.ceil(joined?.rows ?? rows)];

  const chooseAnother = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.files?.[0];
    if (next) readPicture(next).then(onChoose, () => setBroken(true));
  };

  useEffect(() => {
    let open = true;
    openPicture(file)
      .then((image) => {
        const size = sizeOf(image);
        const { art, turned } = inspectPicture(image) ?? { art: { x: 0, y: 0, ...size }, turned: false };
        if (!open) return;
        setPicture({ image, ...size, art });
        setShape((current) => ({ ...current, turned }));
      })
      .catch(() => {
        if (open) setBroken(true);
      });
    return () => {
      open = false;
    };
  }, [file]);

  return (
    <dialog
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal();
      }}
      aria-label="Add a picture"
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      className={`${townStyles.dialog} max-w-110 minimal:max-md:mb-0 minimal:max-md:w-full minimal:max-md:max-w-none minimal:max-md:rounded-b-none`}
    >
      <button type="button" onClick={onClose} aria-label="Close" className={`${townStyles.close} absolute top-2 right-2`}>
        <TbX size={22} />
      </button>
      <h2 className="font-helvetica text-2xl font-bold">Add a picture</h2>
      {broken && (
        <div role="alert" className="mt-3.5 rounded-xl border-2 border-diwa-magenta bg-diwa-magenta/10 p-4">
          <p className="flex items-center gap-2 font-helvetica font-bold wrap-anywhere text-diwa-magenta">
            <TbAlertTriangle size={22} className="shrink-0" />
            {file.name} did not open
          </p>
          <p className="mt-1.5">The file may be damaged. Choose another SVG or PNG.</p>
        </div>
      )}
      {picture && (
        <>
          {!joined && (
            <div className="mt-3.5 grid h-42.5 place-items-center rounded-xl border-2 border-diwa-dark-blue bg-diwa-cyan/10 minimal:border-0 minimal:bg-diwa-dark-blue/5">
              <img src={picture.image.src} alt={name} className="h-36 max-w-full object-contain" />
            </div>
          )}
          <p className="mt-2.5 mb-3.5 flex justify-between text-sm">
            <b className="font-helvetica">
              {picture.width} × {picture.height} px
            </b>
            {wide} × {deep} {wide * deep === 1 ? "tile" : "tiles"}
          </p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label>
              Asset name
              <input value={name} onChange={(e) => setName(e.target.value)} className={field} />
            </label>
            <label>
              Category
              <select
                value={category || categories[0]}
                onChange={(e) => setCategory(e.target.value)}
                className={`${field} capitalize`}
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <div role="group" aria-label="Place it on" className="col-span-2">
              Place it on
              <div className="mt-1 flex gap-1.5">
                {LAYERS.toReversed().map((item) => (
                  <button
                    key={item.level}
                    type="button"
                    aria-pressed={level === item.level}
                    onClick={() => {
                      setLevel(item.level);
                      setCategory("");
                    }}
                    className={townStyles.layerChoice}
                  >
                    {item.level} {item.name}
                  </button>
                ))}
              </div>
            </div>
            {level > 1 && (
              <div className="col-span-2">
                <JoinFields on={joins} picture={joined} shape={shape} theme={theme} mirrors onToggle={setJoins} onChange={setShape} />
              </div>
            )}
          </div>
        </>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <label className={`${pill} ${broken ? "bg-diwa-orange" : "bg-white"}`}>
          <TbPhotoPlus size={20} />
          CHOOSE ANOTHER
          <PictureInput onChange={chooseAnother} />
        </label>
        {picture && (
          <button
            type="button"
            onClick={() => onAdd(joined ?? { ...details, src: shrinkPicture(picture.image, size), ...size, cols, rows })}
            className={`${pill} bg-diwa-orange`}
          >
            <TbPlus size={20} />
            ADD
          </button>
        )}
      </div>
    </dialog>
  )
}