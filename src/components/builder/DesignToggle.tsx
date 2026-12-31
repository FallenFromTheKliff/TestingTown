import { pressedTone, townStyles } from "../../utils/styles";

import type { Builder, Design } from "../../hooks/useBuilder";

const designs: [Design, string, string][] = [
  ["both", "BOTH", "Both designs"],
  ["neo", "NEO", "Neobrutalist only"],
  ["min", "MIN", "Minimalist only"]
];

export default function DesignToggle({ builder, className }: { builder: Builder; className: string }) {
  const { layer, design, setDesign } = builder;

  if (layer === 1) return null;

  return (
    <div role="group" aria-label="Asset design" className={`shrink-0 ${className}`}>
      {designs.map(([id, label, title]) => (
        <button
          key={id}
          type="button"
          aria-pressed={design === id}
          aria-label={title}
          title={title}
          onClick={() => setDesign(id)}
          className={`${townStyles.choice} -ml-0.5 min-h-9.5 flex-1 px-3 first:ml-0 first:rounded-l-full first:pl-4 last:rounded-r-full last:pr-4 focus-visible:z-1 md:min-h-11 minimal:ml-0 ${pressedTone}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}