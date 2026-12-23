import { useEffect, useState } from "react";
import { TbCheck, TbX } from "react-icons/tb";

import { MAX_JOIN_TILES, type Asset, type Theme } from "../../engine/contract/bundle";
import { adjustedSize, joiningSize, type JoinShape } from "../../engine/grid/joining";
import { fitToMap, inspectPicture, sizeOf, type Art } from "../../engine/renderer/picture";
import { townStyles } from "../../utils/styles";

import type { assetOf } from "../../engine/grid/catalog";

import JoinFields from "./JoinFields";

interface JoinSettingsProps {
  picture: ReturnType<typeof assetOf>;
  theme: Theme;
  problem: string;
  onSave: (patch: Partial<Asset>) => void;
  onClose: () => void;
}

export default function JoinSettings({ picture, theme, problem, onSave, onClose }: JoinSettingsProps) {
  const { name, src, category, layer, width, height, cols, rows, base } = picture;
  const joined = Boolean(picture.joins);
  const [on, setOn] = useState(true);
  const [found, setFound] = useState<{ width: number; height: number; art: Art; src: string } | null>(null);
  const [broken, setBroken] = useState(false);
  const [shape, setShape] = useState<JoinShape>({
    tiles: Math.min(MAX_JOIN_TILES, Math.max(cols, rows)),
    turned: cols > rows,
    grow: 0,
    push: 0
  });
  const [refit, setRefit] = useState(!joined);
  const size = refit && found ? joiningSize(found, shape.tiles, shape.turned, found.art) : { width, height, cols, rows, base };
  const next: Asset = { name, src: found?.src ?? src, category, layer, joins: true, ...adjustedSize(size, shape) };

  useEffect(() => {
    let open = true;
    const image = new Image();
    image.onload = () => {
      if (!open) return;
      const fitted = !joined && src.startsWith("data:") ? fitToMap(image) : null;
      const result = fitted ?? inspectPicture(image);
      if (!result) return setBroken(true);
      const level = fitted?.image instanceof HTMLCanvasElement ? fitted.image : null;
      setFound({ ...sizeOf(level ?? image), art: result.art, src: level?.toDataURL("image/png") ?? src });
      if (!joined)
        setShape((current) => ({
          ...current,
          turned: result.turned,
          tiles: result.turned ? Math.max(2, current.tiles) : current.tiles
        }));
    };
    image.onerror = () => {
      if (open) setBroken(true);
    };
    image.src = src;
    return () => {
      open = false;
    };
  }, [src, joined]);

  const change = (value: JoinShape) => {
    if (value.tiles !== shape.tiles || value.turned !== shape.turned) setRefit(true);
    setShape(value);
  };

  return (
    <dialog
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal();
      }}
      aria-label="Joins with itself"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={`${townStyles.dialog} max-w-110 minimal:max-md:mb-0 minimal:max-md:w-full minimal:max-md:max-w-none minimal:max-md:rounded-b-none`}
    >
      <button type="button" onClick={onClose} aria-label="Close" className={`${townStyles.close} absolute top-2 right-2`}>
        <TbX size={22} />
      </button>
      <h2 className="mb-3.5 pr-10 font-helvetica text-2xl font-bold">{name}</h2>
      <JoinFields on={on} picture={found && next} shape={shape} theme={theme} onToggle={setOn} onChange={change} />
      {on && broken && (
        <p role="alert" className="mt-3">
          This picture could not be opened, so it cannot be fitted.
        </p>
      )}
      <p className="mt-3 text-sm">This changes every copy in the town.</p>
      {problem && (
        <p role="alert" className="mt-2 rounded-lg bg-diwa-magenta px-3 py-2 text-sm text-white">
          {problem}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-3">
        <button type="button" onClick={onClose} className={`${townStyles.pill} bg-white`}>
          CANCEL
        </button>
        <button
          type="button"
          disabled={on && !found}
          onClick={() =>
            onSave(
              on
                ? { joins: true, scale: 1, ...(found && found.src !== src && { src: found.src }), ...adjustedSize(size, shape) }
                : { joins: false }
            )
          }
          className={`${townStyles.pill} bg-diwa-orange disabled:cursor-default disabled:bg-diwa-light-gray`}
        >
          <TbCheck size={20} />
          DONE
        </button>
      </div>
    </dialog>
  )
}