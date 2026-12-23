import { useEffect, useId, useRef, useState } from "react";
import { TbArrowLeft, TbArrowRight, TbMenu2, TbX } from "react-icons/tb";

import SwitchMenu, { type MenuSwitch } from "../ui/SwitchMenu";

import type { User } from "../../types/authTypes";

const tear = "L13 11L9 22L14 35L10 47L12 60L8 72L13 85L10 96";
const tab = "M10 0L12 10L24 18L30 27L41 34L40 46L44 57L41 68L44 80L40 90L41 101L30 108L25 117L12 124L10 134";
const townItem =
  "flex min-h-11 w-full cursor-pointer items-center gap-3.5 rounded-lg px-2.5 font-helvetica font-bold focus-visible:bg-diwa-gold focus-visible:outline-none minimal:focus-visible:bg-diwa-cyan/15";

interface SidebarProps {
  user: User;
  avatar: string;
  switches: MenuSwitch[];
  className?: string;
}

export default function Sidebar({ user, avatar, switches, className = "" }: SidebarProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const edgeId = useId();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 64rem)");
    const handleDesktop = (e: MediaQueryListEvent) => e.matches && setOpen(false);
    query.addEventListener("change", handleDesktop);
    return () => query.removeEventListener("change", handleDesktop);
  }, []);

  const strip = (id: string, position: string) => (
    <svg aria-hidden="true" strokeWidth="2" strokeLinejoin="round" className={`absolute w-4.5 stroke-diwa-dark-blue ${position}`}>
      <pattern id={`${edgeId}${id}`} width="18" height="96" patternUnits="userSpaceOnUse">
        <path d={`M0 0L10 0${tear}L0 96Z`} className="fill-white stroke-none" />
        <path d={`M10 0${tear}`} className="fill-none" />
      </pattern>
      <rect width="18" height="100%" fill={`url(#${edgeId}${id})`} className="stroke-none" />
    </svg>
  );
  const [openEdge, closeEdge] = [
    { label: "Open the Sidebar", icon: TbArrowRight, expanded: false, position: `fixed left-0 lg:hidden ${className}` },
    { label: "Close the Sidebar", icon: TbArrowLeft, expanded: true, position: "absolute left-full -ml-2" }
  ].map(({ label, icon: Icon, expanded, position }) => (
    <div key={label} className={`pointer-events-none inset-y-0 w-13 text-diwa-dark-blue minimal:hidden ${position}`}>
      <button
        type="button"
        onClick={() => setOpen(!expanded)}
        aria-label={label}
        aria-expanded={expanded}
        className="pointer-events-auto absolute top-4.5 left-0 h-25 w-13 cursor-pointer hover:text-diwa-blue focus-visible:text-diwa-magenta focus-visible:outline-none"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 52 134"
          preserveAspectRatio="none"
          className="drop-brutal brutal-offset-3 size-full overflow-visible"
        >
          <path d={`${tab}H0V0Z`} className="fill-white" />
          <path
            d={tab}
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            className="fill-none stroke-diwa-dark-blue"
          />
        </svg>
        <Icon size={26} className="absolute top-1/2 left-2 -translate-y-1/2" />
      </button>
      {strip(`${expanded}Top`, "top-0 h-4.75 -scale-y-100")}
      {strip(`${expanded}Bottom`, "bottom-0 h-[calc(100%-117px)]")}
    </div>
  ));

  return (
    <>
      {openEdge}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open the Sidebar"
        aria-expanded={open}
        className="pointer-events-auto fixed top-4.5 left-4.5 hidden size-11 cursor-pointer place-items-center rounded-full bg-white text-diwa-dark-blue shadow-[0_1px_3px_rgb(0_55_123/0.16)] hover:bg-diwa-cyan/10 focus-visible:outline-3 focus-visible:outline-diwa-cyan minimal:grid lg:hidden!"
      >
        <TbMenu2 size={22} />
      </button>
      <dialog
        ref={ref}
        aria-label="Sidebar"
        onClose={close}
        onClick={(e) => e.target === e.currentTarget && close()}
        className="m-0 h-dvh max-h-none w-71 max-w-none overflow-visible bg-transparent p-0 font-franklin text-diwa-dark-blue backdrop:bg-black/60 minimal:backdrop:bg-diwa-dark-blue/35 lg:hidden"
      >
        {closeEdge}
        <nav className="relative flex h-full flex-col overflow-y-auto bg-white pb-6">
          <button
            type="button"
            onClick={close}
            aria-label="Close the Sidebar"
            className="absolute top-4 right-4 hidden size-11 cursor-pointer place-items-center rounded-full bg-diwa-dark-blue/5 hover:bg-diwa-cyan/10 minimal:grid"
          >
            <TbX size={22} />
          </button>
          <div className="flex items-center gap-4 px-5 pt-6 pb-1">
            <span className="brutal block rounded-lg bg-wood p-2 minimal:bg-transparent minimal:p-0 minimal:shadow-none!">
              <span
                aria-hidden="true"
                style={{ backgroundImage: `url(${avatar})` }}
                className="portrait block shrink-0 size-19 rounded-xs minimal:size-14"
              />
            </span>
            <span>
              <b className="block font-helvetica text-2xl">{user.name.split(" ")[0]}</b>
              <span className="block text-diwa-dark-blue/75 capitalize">{user.role.toLowerCase()}</span>
            </span>
          </div>
          <div className="flex flex-col gap-0.5 px-3.5 pt-3.5">
            <div className="flex items-center gap-2.5 px-2.5 pb-1 text-sm text-diwa-dark-blue/75">
              Settings
              <span className="h-0.5 flex-1 bg-diwa-light-gray" />
            </div>
            <SwitchMenu switches={switches} className={`${townItem} hover:bg-diwa-cyan/10`} />
          </div>
        </nav>
      </dialog>
    </>
  )
}