import { useEffect, useState } from "react";
import { TbAlertTriangle, TbPlus, TbX } from "react-icons/tb";

import { LAYERS, type Asset } from "../../engine/contract/bundle";
import { assetFrom, categoriesOn, loadPicture, pictureName, type Picture } from "../../utils/pictures";
import { townStyles } from "../../utils/styles";

const { pill, field } = townStyles;

interface Item {
  id: string;
  name: string;
  picture: Picture | null;
}

interface AddPicturesProps {
  files: File[];
  layer: number;
  onAdd: (assets: Asset[]) => void;
  onClose: () => void;
}

export default function AddPictures({ files, layer, onAdd, onClose }: AddPicturesProps) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [level, setLevel] = useState(layer);
  const [category, setCategory] = useState("");
  const categories = categoriesOn(level);
  const ready = items?.flatMap(({ name, picture }) => (picture ? [{ name, picture }] : [])) ?? [];

  const rename = (id: string, name: string) => setItems((current) => current?.map((item) => (item.id === id ? { ...item, name } : item)) ?? null);
  const remove = (id: string) => setItems((current) => current?.filter((item) => item.id !== id) ?? null);
  const add = () =>
    onAdd(
      ready.map(({ name, picture }) =>
        assetFrom(picture, { name: name.trim() || "Picture", category: category || categories[0], layer: level })
      )
    );

  useEffect(() => {
    let open = true;
    Promise.all(
      files.map(async (file) => ({ id: crypto.randomUUID(), name: pictureName(file), picture: await loadPicture(file).catch(() => null) }))
    ).then((next) => {
      if (open) setItems(next);
    });
    return () => {
      open = false;
    };
  }, [files]);

  return (
    <dialog
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal();
      }}
      aria-label="Add pictures"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={`${townStyles.dialog} max-w-140 minimal:max-md:mb-0 minimal:max-md:w-full minimal:max-md:max-w-none minimal:max-md:rounded-b-none`}
    >
      <button type="button" onClick={onClose} aria-label="Close" className={`${townStyles.close} absolute top-2 right-2`}>
        <TbX size={22} />
      </button>
      <h2 className="font-helvetica text-2xl font-bold">Add {files.length} pictures</h2>
      <div className="mt-3.5 grid grid-cols-2 gap-3 text-sm max-md:grid-cols-1">
        <div role="group" aria-label="Place them on">
          Place them on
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
        <label>
          Category
          <select value={category || categories[0]} onChange={(e) => setCategory(e.target.value)} className={`${field} capitalize`}>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ul className="mt-4 flex max-h-[45dvh] flex-col gap-2 overflow-y-auto border-y-2 border-dashed border-diwa-dark-blue/35 py-3 minimal:border-y minimal:border-solid minimal:border-diwa-dark-blue/10">
        {!items && <li className="py-6 text-center">Opening the pictures...</li>}
        {items?.map(({ id, name, picture }) => (
          <li key={id} className="flex items-center gap-3">
            <span className="grid size-14 shrink-0 place-items-center rounded-lg border-2 border-diwa-dark-blue bg-diwa-cyan/10 minimal:border-0 minimal:bg-diwa-dark-blue/5">
              {picture ? <img src={picture.image.src} alt="" className="size-11 object-contain" /> : <TbAlertTriangle size={24} className="text-diwa-magenta" />}
            </span>
            {picture ? (
              <input
                value={name}
                onChange={(e) => rename(id, e.target.value)}
                aria-label="Asset name"
                className={`${field} mt-0! min-w-0 flex-1`}
              />
            ) : (
              <p className="min-w-0 flex-1 text-sm wrap-anywhere text-diwa-magenta">{name} did not open, so it will be left out.</p>
            )}
            <button type="button" onClick={() => remove(id)} aria-label={`Leave out ${name}`} className={townStyles.square}>
              <TbX size={18} />
            </button>
          </li>
        ))}
        {items && !items.length && <li className="py-6 text-center">No pictures left to add.</li>}
      </ul>
      <p className="mt-3 text-sm">Fences and walls: turn on "Joins with itself" in each picture's details after adding.</p>
      <div className="mt-4 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onClose} className={`${pill} bg-white`}>
          CANCEL
        </button>
        <button type="button" disabled={!ready.length} onClick={add} className={`${pill} bg-diwa-orange disabled:cursor-default disabled:bg-diwa-light-gray`}>
          <TbPlus size={20} />
          ADD {ready.length || ""}
        </button>
      </div>
    </dialog>
  )
}