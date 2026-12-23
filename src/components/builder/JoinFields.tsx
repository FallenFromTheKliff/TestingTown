import { TbArrowDown, TbArrowUp, TbMinus, TbPlus } from "react-icons/tb";

import { catalogOf } from "../../data/townData";
import { MAX_JOIN_TILES, type Asset, type Theme } from "../../engine/contract/bundle";
import JoiningPreview from "../../engine/renderer/JoiningPreview";
import { pressedTone, townStyles } from "../../utils/styles";

import type { JoinShape } from "../../engine/grid/joining";

const counts = Array.from({ length: MAX_JOIN_TILES }, (_, index) => index + 1);
const sides = [
  ["Left", false],
  ["Right", true]
] as const;
const steps = [
  ["Bigger", TbPlus, 1, 0],
  ["Smaller", TbMinus, -1, 0],
  ["Up", TbArrowUp, 0, -1],
  ["Down", TbArrowDown, 0, 1]
] as const;
const option = `${townStyles.choice} h-10 flex-1 rounded-lg disabled:cursor-default disabled:opacity-40 ${pressedTone}`;

interface JoinFieldsProps {
  on: boolean;
  picture: Asset | null;
  shape: JoinShape;
  theme: Theme;
  mirrors?: boolean;
  onToggle: (on: boolean) => void;
  onChange: (shape: JoinShape) => void;
}

export default function JoinFields({ on, picture, shape, theme, mirrors = false, onToggle, onChange }: JoinFieldsProps) {
  const { tiles, turned, grow, push } = shape;
  const refit = (patch: Partial<JoinShape>) => onChange({ ...shape, ...patch, grow: 0, push: 0 });

  return (
    <div className="text-sm">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => onToggle(!on)}
        className={`${townStyles.choice} group flex min-h-13 w-full items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-left hover:bg-diwa-cyan/10 minimal:bg-diwa-dark-blue/5`}
      >
        <span>
          Joins with itself<span className="block font-franklin font-normal">For fences, walls and hedges</span>
        </span>
        <span
          aria-hidden="true"
          className="flex h-8 w-13 shrink-0 items-center rounded-full border-2 border-diwa-dark-blue bg-diwa-light-gray px-0.5 group-aria-checked:bg-diwa-cyan minimal:h-7 minimal:w-12 minimal:border-0 minimal:px-1"
        >
          <span className="size-6 rounded-full border-2 border-diwa-dark-blue bg-white group-aria-checked:translate-x-5 minimal:size-5 minimal:border-0" />
        </span>
      </button>
      {on && picture && (
        <>
          <div className="mt-3">
            <JoiningPreview catalog={catalogOf(theme)} picture={picture} theme={theme} />
          </div>
          <p className="mt-1.5">Change it until the pieces meet.</p>
          <div className="mt-2 grid grid-cols-4 gap-1.5 max-md:grid-cols-2">
            {steps.map(([label, Icon, wider, lower]) => (
              <button
                key={label}
                type="button"
                onClick={() => onChange({ ...shape, grow: grow + wider, push: push + lower })}
                className={townStyles.fileButton}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div role="group" aria-label="Tiles one piece covers">
              Tiles one piece covers
              <div className="mt-1 flex gap-1.5">
                {counts.map((count) => (
                  <button
                    key={count}
                    type="button"
                    disabled={count === 1 && turned && !mirrors}
                    aria-pressed={tiles === count}
                    onClick={() => refit({ tiles: count })}
                    className={option}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>
            <div role="group" aria-label="Lower side of the picture">
              Lower side of the picture
              <div className="mt-1 flex gap-1.5">
                {sides.map(([label, value]) => (
                  <button
                    key={label}
                    type="button"
                    disabled={value && tiles === 1 && !mirrors}
                    aria-pressed={turned === value}
                    onClick={() => refit({ turned: value })}
                    className={option}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}