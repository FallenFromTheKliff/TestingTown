import { useEffect, useState } from "react";
import { TbAlertTriangle, TbPhotoPlus, TbPlus, TbX } from "react-icons/tb";

import { LAYERS, type Asset } from "../../engine/contract/bundle";
import { townStyles } from "../../utils/styles";

const { pill, field } = townStyles;
const MAX_PIXELS = 1024;

interface Picture { src: string; width: number; height: number; artWidth: number; artHeight: number };

const readPicture = (image: HTMLImageElement, type: string): Picture => {
  const { src, naturalWidth, naturalHeight } = image;
  const [width, height] = [naturalWidth || 64, naturalHeight || 64];
  if (type === "image/svg+xml") return { src, width, height, artWidth: width, artHeight: height };
  const ratio = Math.min(1, MAX_PIXELS / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let [left, right, top, bottom] = [canvas.width, 0, canvas.height, 0];
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 20) continue;
    const x = (i >> 2) % canvas.width;
    const y = Math.floor((i >> 2) / canvas.width);
    left = Math.min(left, x);
    right = Math.max(right, x + 1);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y + 1);
  }
  return { src: ratio < 1 ? canvas.toDataURL("image/png") : src, width, height, artWidth: Math.max(1, right - left) / ratio, artHeight: Math.max(1, bottom - top) / ratio };
};

interface AddPictureProps {
  file: File;
  layer: number;
  onChoose: (file: File) => void;
  onAdd: (asset: Asset) => void;
  onClose: () => void;
}

export default function AddPicture({ file, layer, onChoose, onAdd, onClose }: AddPictureProps) {
  const [picture, setPicture] = useState<Picture | null>(null);
  const [broken, setBroken] = useState(false);
  const [name, setName] = useState(file.name.replace(/\.\w+$/, ""));
  const [level, setLevel] = useState(layer);
  const [category, setCategory] = useState("");
  const categories = level === 1 ? ["tiles", "roads"] : ["decoration", "buildings", "characters"];
  const fit = picture ? Math.min(1, 192 / picture.width) : 1;
  const size = picture && level > 1 ? { width: Math.round(picture.width * fit), height: Math.round(picture.height * fit) } : { width: 64, height: 64 };
  const cols = picture && level > 1 ? picture.artWidth * fit / 64 : 1;
  const rows = picture && level > 1 ? Math.min(cols, picture.artHeight * fit / 64) : 1;
  const [columns, depth] = [Math.ceil(cols), Math.ceil(rows)];

  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => setPicture(readPicture(image, file.type));
      image.onerror = () => setBroken(true);
      image.src = String(reader.result);
    };
    reader.onerror = () => setBroken(true);
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);

  return (
    <dialog
      ref={(dialog) => { if (dialog && !dialog.open) dialog.showModal(); }}
      aria-label="Add a picture"
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      className={`${townStyles.dialog} max-w-110 minimal:max-md:mb-0 minimal:max-md:w-full minimal:max-md:max-w-none minimal:max-md:rounded-b-none`}
    >
      <button type="button" onClick={onClose} aria-label="Close" className={`${townStyles.close} absolute top-2 right-2`}><TbX size={22} /></button>
      <h2 className="font-helvetica text-2xl font-bold">Add a picture</h2>
      {broken && (
        <div role="alert" className="mt-3.5 rounded-xl border-2 border-diwa-magenta bg-diwa-magenta/10 p-4">
          <p className="flex items-center gap-2 font-helvetica font-bold wrap-anywhere text-diwa-magenta"><TbAlertTriangle size={22} className="shrink-0" />{file.name} did not open</p>
          <p className="mt-1.5">The file may be damaged. Choose another SVG or PNG.</p>
        </div>
      )}
      {picture && (
        <>
          <div className="mt-3.5 grid h-42.5 place-items-center rounded-xl border-2 border-diwa-dark-blue bg-diwa-cyan/10 minimal:border-0 minimal:bg-diwa-dark-blue/5"><img src={picture.src} alt={name} className="h-36 max-w-full object-contain" /></div>
          <p className="mt-2.5 mb-3.5 flex justify-between text-sm"><b className="font-helvetica">{picture.width} × {picture.height} px</b>{columns} × {depth} {columns * depth === 1 ? "tile" : "tiles"}</p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label>Asset name<input value={name} onChange={(e) => setName(e.target.value)} className={field} /></label>
            <label>Category<select value={category || categories[0]} onChange={(e) => setCategory(e.target.value)} className={`${field} capitalize`}>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
            <div role="group" aria-label="Place it on" className="col-span-2">
              Place it on
              <div className="mt-1 flex gap-1.5">
                {LAYERS.toReversed().map((item) => <button key={item.level} type="button" aria-pressed={level === item.level} onClick={() => { setLevel(item.level); setCategory(""); }} className={townStyles.layerChoice}>{item.level} {item.name}</button>)}
              </div>
            </div>
          </div>
        </>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <label className={`${pill} ${broken ? "bg-diwa-orange" : "bg-white"}`}><TbPhotoPlus size={20} />CHOOSE ANOTHER<input type="file" accept="image/svg+xml,image/png" onChange={(e) => e.target.files?.[0] && onChoose(e.target.files[0])} className="sr-only" /></label>
        {picture && <button type="button" onClick={() => onAdd({ name: name.trim() || "Picture", src: picture.src, ...size, cols, rows, category: category || categories[0], layer: level })} className={`${pill} bg-diwa-orange`}><TbPlus size={20} />ADD</button>}
      </div>
    </dialog>
  )
}