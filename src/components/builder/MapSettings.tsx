import type { ChangeEvent } from "react";
import { TbCheck, TbDownload, TbMinus, TbPlus, TbRefresh, TbUpload } from "react-icons/tb";

import { catalog, createTown } from "../../data/townData";
import { validateTown } from "../../engine/grid/validate";
import { townStyles } from "../../utils/styles";

import type { Builder } from "../../hooks/useBuilder";

const { square, fileButton, heading, toggle } = townStyles;

export default function MapSettings({ builder, headings = false }: { builder: Builder; headings?: boolean }) {
  const { town, run, cancel, grid, setGrid, resize, setWarning, setQuestion } = builder;
  const { cols, rows, custom } = town;

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(town)], { type: "application/json" }));
    Object.assign(document.createElement("a"), {
      href: url,
      download: `detached-town-${new Date().toISOString().slice(0, 10)}.json`
    }).click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const restore = async (e: ChangeEvent<HTMLInputElement>) => {
    const backup = e.target.files?.[0];
    if (!backup) return;
    const next = validateTown(await backup.text().catch(() => ""), catalog);
    if (!next) return setWarning("That file is not a backup of this town");
    setQuestion({
      message: "Replace this town?",
      description: "The backup you chose will take the place of the town you see now.",
      confirmText: "REPLACE",
      onConfirm: () => {
        run({ type: "replace", town: next });
        cancel();
      }
    });
  };

  const gridToggle = (
    <button type="button" role="checkbox" aria-checked={grid} onClick={() => setGrid(!grid)} className={toggle}>
      <span
        aria-hidden="true"
        className={`grid size-5.5 place-items-center rounded-md border-2 border-diwa-dark-blue ${grid ? "bg-diwa-gold" : "bg-white"}`}
      >
        {grid && <TbCheck size={16} strokeWidth={4} />}
      </span>
      Tile grid
    </button>
  );
  const sizeSteps = (
    [
      ["Columns", cols, 1, 0],
      ["Rows", rows, 0, 1]
    ] as const
  ).map(([label, value, x, y]) => (
    <div key={label} className="flex items-center text-sm max-md:text-base">
      <span className="flex-1">{label}</span>
      <button type="button" onClick={() => resize(-x, -y)} aria-label={`Remove one: ${label}`} className={square}>
        <TbMinus size={18} />
      </button>
      <output className="w-10 text-center font-helvetica font-bold">{value}</output>
      <button type="button" onClick={() => resize(x, y)} aria-label={`Add one: ${label}`} className={square}>
        <TbPlus size={18} />
      </button>
    </div>
  ));
  const fileButtons = (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={download} className={fileButton}>
        <TbDownload size={17} />
        Download
      </button>
      <label className={fileButton}>
        <TbUpload size={17} />
        Restore
        <input
          type="file"
          accept="application/json,.json"
          onClick={(e) => {
            e.currentTarget.value = "";
          }}
          onChange={restore}
          className="sr-only"
        />
      </label>
      <button
        type="button"
        onClick={() =>
          setQuestion({
            message: "Reset the town?",
            description: "Every item goes back to the starting layout. Pictures you added stay in your assets.",
            confirmText: "RESET",
            onConfirm: () => {
              run({ type: "replace", town: { ...createTown(), custom } });
              cancel();
            }
          })
        }
        className={`${fileButton} col-span-2`}
      >
        <TbRefresh size={17} />
        Reset to the starting town
      </button>
    </div>
  );

  if (!headings)
    return (
      <>
        <div className="flex flex-col gap-2.5 border-t-2 border-dashed border-diwa-dark-blue/35 px-1 pt-2">
          {sizeSteps}
          {gridToggle}
        </div>
        <div className="border-t-2 border-dashed border-diwa-dark-blue/35 pt-2.5">{fileButtons}</div>
      </>
    )

  return (
    <>
      {gridToggle}
      <h3 className={heading}>MAP SIZE</h3>
      <div className="flex flex-col gap-1.5 minimal:gap-2.5">{sizeSteps}</div>
      <h3 className={heading}>BACKUP</h3>
      {fileButtons}
    </>
  )
}