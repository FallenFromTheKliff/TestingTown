export const townClouds = [
  "top-42 -left-22 w-50 md:w-64 xl:w-95",
  "top-22 -right-17 w-44 md:w-56 xl:w-82",
  "bottom-17 left-1/20 w-28 xl:w-46",
  "bottom-32 right-1/20 w-26 xl:w-40"
];

const goldFocus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-diwa-gold! minimal:focus-visible:outline-diwa-cyan!";

export const pressedTone = "bg-white hover:bg-diwa-cyan/10 aria-pressed:bg-diwa-gold minimal:bg-diwa-dark-blue/5 minimal:aria-pressed:bg-diwa-dark-blue minimal:aria-pressed:text-white";
export const menuItem = "flex min-h-11.5 w-full cursor-pointer items-center gap-3 px-4 hover:bg-diwa-cyan/10 focus-visible:bg-diwa-gold focus-visible:outline-none minimal:focus-visible:bg-diwa-cyan/10";

const choice = `cursor-pointer border-2 border-diwa-dark-blue minimal:border-transparent font-helvetica text-sm font-bold whitespace-nowrap ${goldFocus}`;

export const townStyles = {
  dialog: "brutal brutal-offset-6 m-auto w-11/12 rounded-xl bg-white p-6 font-franklin text-diwa-dark-blue backdrop:bg-black/60 minimal:rounded-2xl minimal:backdrop:bg-diwa-dark-blue/35",
  close: "grid size-11 cursor-pointer place-items-center rounded-full hover:bg-diwa-cyan/10 minimal:bg-diwa-dark-blue/5",
  pill: `brutal brutal-interactive flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full px-4 font-helvetica text-sm font-bold whitespace-nowrap has-focus-visible:bg-diwa-gold max-md:px-3 ${goldFocus}`,
  square: `grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border-2 border-diwa-dark-blue bg-white hover:bg-diwa-cyan/10 minimal:border-transparent minimal:bg-diwa-dark-blue/5 minimal:hover:bg-diwa-cyan/15 max-md:size-11 ${goldFocus}`,
  choice,
  layerChoice: `${choice} h-10 flex-1 rounded-lg px-1.5 ${pressedTone}`,
  signPill: "mt-4.5 flex min-h-12 items-center justify-center gap-2.5 rounded-full font-helvetica font-bold",
  fileButton: `flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-2 border-diwa-dark-blue font-helvetica text-xs font-bold hover:bg-diwa-cyan/10 minimal:rounded-full minimal:border-transparent minimal:bg-diwa-dark-blue/5 has-focus-visible:bg-diwa-gold max-md:min-h-11.5 ${goldFocus}`,
  field: `mt-1 h-10 w-full rounded-lg border-2 border-diwa-dark-blue bg-white px-2.5 minimal:rounded-xl minimal:border minimal:border-diwa-dark-blue/20 ${goldFocus}`,
  heading: "my-1.5 border-t-2 border-dashed border-diwa-dark-blue/35 pt-1.5 font-helvetica text-xs font-bold minimal:border-t minimal:border-solid minimal:border-diwa-dark-blue/10 minimal:pt-3 minimal:tracking-widest minimal:text-diwa-dark-blue/70",
  layerRow: `flex h-12 flex-1 cursor-pointer items-center gap-2.5 rounded-xl border-2 border-diwa-dark-blue/35 minimal:border-transparent px-2 text-left ${pressedTone} aria-pressed:brutal aria-pressed:brutal-offset-3 ${goldFocus}`,
  eye: `grid size-9.5 cursor-pointer place-items-center rounded-lg hover:bg-diwa-cyan/10 max-md:size-11 ${goldFocus}`,
  toggle: `flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2 text-left text-sm hover:bg-diwa-cyan/10 max-md:min-h-11 max-md:text-base ${goldFocus}`,
  assetCard: `flex w-28 shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-xl border-2 border-diwa-dark-blue/35 bg-white px-1 py-1.5 hover:bg-diwa-cyan/10 aria-pressed:border-diwa-dark-blue aria-pressed:bg-diwa-gold minimal:border minimal:border-diwa-dark-blue/15 minimal:aria-pressed:border-2 minimal:aria-pressed:border-diwa-cyan minimal:aria-pressed:bg-white ${goldFocus}`
};