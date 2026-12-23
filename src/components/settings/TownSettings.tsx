import { useEffect, useRef } from "react";
import { TbSettings } from "react-icons/tb";

import { changeSettings, isLightweight, setLightweight, useSettings, type Settings } from "../../settings/performance";
import { townStyles } from "../../utils/styles";

import type { Theme } from "../../engine/contract/bundle";

const parts: [keyof Settings, string][] = [
  ["walking", "Walking townspeople"],
  ["clouds", "Moving clouds"],
  ["animations", "Page animations"],
  ["outlines", "Outline effects"]
];
const extras: [keyof Settings, string][] = [
  ["arrows", "Arrow buttons"],
  ["tips", "Tips"],
  ["speed", "Speed Display"]
];
const gearButton =
  "brutal brutal-interactive absolute top-4 right-7 grid size-12.5 cursor-pointer place-items-center rounded-full bg-white aria-expanded:bg-diwa-gold minimal:size-11 minimal:aria-expanded:bg-diwa-dark-blue minimal:aria-expanded:text-white max-md:right-4.5";
const panelPlace =
  "brutal brutal-offset-6 absolute top-20 right-7 max-h-[calc(100dvh-6.5rem)] w-80 max-w-[calc(100vw-2.25rem)] overflow-y-auto rounded-2xl bg-white p-4 outline-none max-md:right-4.5";
const lightweightButton =
  "flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-diwa-dark-blue bg-white px-3.5 py-3 text-left hover:bg-diwa-cyan/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-diwa-dark-blue aria-checked:bg-diwa-gold minimal:border-transparent minimal:bg-diwa-dark-blue/5 minimal:focus-visible:outline-diwa-cyan minimal:aria-checked:bg-diwa-cyan/15";
const switchRow = `${townStyles.toggle} min-h-11 justify-between px-3.5 text-base`;
const group =
  "mt-2 border-t-2 border-dashed border-diwa-dark-blue/35 pt-2 minimal:border-t minimal:border-solid minimal:border-diwa-dark-blue/10";

const knob = (on: boolean) => (
  <span
    aria-hidden="true"
    className={`relative block h-6.5 w-12 shrink-0 rounded-full border-2 border-diwa-dark-blue minimal:border-transparent ${on ? "bg-diwa-green minimal:bg-diwa-cyan" : "bg-diwa-light-gray"}`}
  >
    <span
      className={`absolute top-0.5 size-4.5 rounded-full animated:transition-[left] ${on ? "left-6 bg-white" : "left-0.5 bg-diwa-dark-blue minimal:bg-white"}`}
    />
  </span>
);

interface TownSettingsProps {
  open: boolean;
  theme: Theme;
  onToggle: (open: boolean) => void;
  onTheme: (theme: Theme) => void;
}

export default function TownSettings({ open, theme, onToggle, onTheme }: TownSettingsProps) {
  const panel = useRef<HTMLElement>(null);
  const settings = useSettings();
  const lightweight = isLightweight(settings);
  const minimal = theme === "minimalist";

  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  const row = (label: string, on: boolean, onPress: () => void) => (
    <button key={label} type="button" role="switch" aria-checked={on} onClick={onPress} className={switchRow}>
      {label}
      {knob(on)}
    </button>
  );
  const rowsOf = (list: typeof parts) =>
    list.map(([key, label]) => row(label, settings[key], () => changeSettings({ [key]: !settings[key] })));

  return (
    <>
      <button type="button" onClick={() => onToggle(!open)} aria-label="Town Settings" aria-expanded={open} className={gearButton}>
        <TbSettings size={27} />
      </button>
      {open && (
        <section ref={panel} tabIndex={-1} aria-label="Town Settings" className={panelPlace}>
          <h2 className="mb-3 px-1 font-helvetica text-xl font-bold">Town Settings</h2>
          <button
            type="button"
            role="switch"
            aria-checked={lightweight}
            aria-label="Lightweight mode"
            aria-describedby="lightweight-help"
            onClick={() => setLightweight(!lightweight)}
            className={lightweightButton}
          >
            <span>
              <b className="block font-helvetica text-lg/tight">Lightweight mode</b>
              <span id="lightweight-help" className="block text-sm">
                Runs smoother on older devices
              </span>
            </span>
            {knob(lightweight)}
          </button>
          <div className="mt-2">{rowsOf(parts)}</div>
          <div className={group}>
            {rowsOf(extras)}
            {row("Minimalist UI", minimal, () => onTheme(minimal ? "neobrutalist" : "minimalist"))}
          </div>
        </section>
      )}
    </>
  )
}