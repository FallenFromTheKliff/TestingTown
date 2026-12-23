import { useState } from "react";
import { TbMagnet, TbTrash } from "react-icons/tb";

import { LAYERS } from "../../engine/contract/bundle";
import { townStyles } from "../../utils/styles";

import { arrows } from "./PlacingTools";

import type { Builder } from "../../hooks/useBuilder";

const { choice, field, layerChoice, pill, square } = townStyles;
const MIN_PIXELS = 16;

interface LayerPickerProps {
  label: string;
  value: number;
  onPick: (level: number) => void;
}

export function LayerPicker({ label, value, onPick }: LayerPickerProps) {
  return (
    <div role="group" aria-label={label} className="flex gap-1.5">
      {LAYERS.slice(0, 2)
        .toReversed()
        .map(({ level, name }) => (
          <button key={level} type="button" aria-pressed={value === level} onClick={() => onPick(level)} className={layerChoice}>
            {level} {name}
          </button>
        ))}
    </div>
  )
}

export function MovePads({ builder }: { builder: Builder }) {
  const pads = [
    { label: "Move by tile", onStep: builder.moveBy },
    { label: "Nudge by 1px", onStep: builder.nudge }
  ];

  return pads.map(({ label, onStep }) => (
    <div key={label}>
      <b className="mb-1.5 block font-helvetica text-xs">{label}</b>
      <div className="grid w-max grid-cols-3 gap-1.5">
        {arrows.map(({ way, Icon, x, y, place }) => (
          <button
            key={way}
            type="button"
            onClick={() => onStep(x, y)}
            aria-label={`${label}, ${way}`}
            className={`${square} md:size-10 ${place}`}
          >
            <Icon size={20} />
          </button>
        ))}
      </div>
    </div>
  ));
}

export function DeleteButton({ builder }: { builder: Builder }) {
  const { object, assetId, run, cancel, remove, setQuestion } = builder;

  if (!object && !assetId?.startsWith("custom-")) return null;

  const askFirst = () =>
    setQuestion({
      message: "Delete this picture?",
      description: "Every copy of it in the town will be removed too.",
      confirmText: "DELETE",
      onConfirm: () => {
        run({ type: "deletePicture", code: assetId! });
        cancel();
      }
    });

  return (
    <button
      type="button"
      onClick={object ? remove : askFirst}
      aria-label={object ? "Delete this copy" : "Delete this picture and every copy"}
      className={`${pill} bg-diwa-magenta text-white`}
    >
      <TbTrash size={20} />
      <span className="max-md:hidden">{object ? "DELETE" : "DELETE PICTURE"}</span>
    </button>
  )
}

export default function AssetDetails({ builder }: { builder: Builder }) {
  const { asset, object, categories, updateAsset, setCopyLayer, setWarning, setJoining } = builder;
  const [sizing, setSizing] = useState<number | null>(null);

  if (!asset) return null;

  const scale = sizing ?? asset.scale;
  const smallest = Math.min(0.5, Math.ceil(((MIN_PIXELS * asset.scale) / asset.width) * 100) / 100);

  const rename = (value: string) => {
    const name = value.trim();
    if (name && name !== asset.name) updateAsset({ name });
  };
  const rescale = () => {
    if (sizing && sizing !== asset.scale) updateAsset({ scale: sizing });
    setSizing(null);
  };

  return (
    <>
      <label>
        Asset name
        <input key={asset.name} defaultValue={asset.name} onBlur={(e) => rename(e.target.value)} className={field} />
      </label>
      <label>
        Category
        <select value={asset.category} onChange={(e) => updateAsset({ category: e.target.value })} className={`${field} capitalize`}>
          {categories.slice(1).map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      {asset.layer > 1 && (
        <>
          <label>
            Display scale {Math.round(scale * 100)}%
            <input
              type="range"
              min={smallest}
              max={2}
              step={0.01}
              value={scale}
              onChange={(e) => setSizing(Number(e.target.value))}
              onPointerUp={rescale}
              onPointerCancel={() => setSizing(null)}
              onKeyUp={rescale}
              className="mt-1 block h-8 w-full accent-diwa-orange minimal:accent-diwa-cyan"
            />
          </label>
          <div>
            <span className="mb-1 block">Joins with itself</span>
            <button
              type="button"
              onClick={() => {
                setWarning("");
                setJoining(true);
              }}
              className={`${choice} flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-white hover:bg-diwa-cyan/10 minimal:bg-diwa-dark-blue/5`}
            >
              <TbMagnet size={18} />
              {asset.joins ? "On" : "Off"}, change
            </button>
          </div>
        </>
      )}
      {object && (
        <div className="max-md:hidden">
          <span className="mb-1 block">This copy is on</span>
          <LayerPicker label="This copy is on" value={object.layer} onPick={setCopyLayer} />
        </div>
      )}
      {asset.layer > 1 && (
        <div>
          <span className="mb-1 block">New copies go on</span>
          <LayerPicker label="New copies go on" value={asset.layer} onPick={(level) => updateAsset({ layer: level })} />
        </div>
      )}
    </>
  )
}