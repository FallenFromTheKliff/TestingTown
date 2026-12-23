import { useEffect, useId, useRef, useState } from "react";
import { TbArrowLeft, TbArrowRight, TbMenu2, TbShieldLock, TbX } from "react-icons/tb";

import type { User } from "../../types/authTypes";

const tear = "L13 11L9 22L14 35L10 47L12 60L8 72L13 85L10 96";
const tab = "M10 0L12 10L24 18L30 27L41 34L40 46L44 57L41 68L44 80L40 90L41 101L30 108L25 117L12 124L10 134";
const tabButton =
  "absolute top-4.5 h-25 w-13 cursor-pointer hover:text-diwa-blue focus-visible:text-diwa-magenta focus-visible:outline-none";

interface SidebarProps {
  user: User;
  avatar: string;
  className?: string;
}

export default function Sidebar({ user, avatar, className = "" }: SidebarProps) {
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

  const paperTab = (
    <svg aria-hidden="true" viewBox="0 0 52 134" preserveAspectRatio="none" className="drop-brutal brutal-offset-3 size-full overflow-visible">
      <path d={`${tab}H0V0Z`} className="fill-white" />
      <path d={tab} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="fill-none stroke-diwa-dark-blue" />
    </svg>
  );
  const tornEdge = (id: string, position: string, fill = "fill-white") => (
    <svg
      aria-hidden="true"
      strokeWidth="2"
      strokeLinejoin="round"
      className={`pointer-events-none absolute w-4.5 stroke-diwa-dark-blue ${position}`}
    >
      <pattern id={`${edgeId}${id}`} width="18" height="96" patternUnits="userSpaceOnUse">
        <path d={`M0 0L10 0${tear}L0 96Z`} className={`stroke-none ${fill}`} />
        <path d={`M10 0${tear}`} className="fill-none" />
      </pattern>
      <rect width="18" height="100%" fill={`url(#${edgeId}${id})`} className="stroke-none" />
    </svg>
  );

  return (
    <>
      <div className={`pointer-events-none fixed inset-y-0 left-0 w-13 text-diwa-dark-blue minimal:hidden lg:hidden ${className}`}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open the Sidebar"
          aria-expanded={false}
          className={`pointer-events-auto left-0 ${tabButton}`}
        >
          {paperTab}
          <TbArrowRight size={26} className="absolute top-1/2 left-2 -translate-y-1/2" />
        </button>
        {tornEdge("top", "top-0 h-4.75 -scale-y-100")}
        {tornEdge("bottom", "bottom-0 h-[calc(100%-117px)]")}
      </div>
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
        className="m-0 h-dvh max-h-none w-73.5 max-w-none overflow-visible bg-transparent p-0 font-franklin text-diwa-dark-blue backdrop:bg-black/60 minimal:w-71 minimal:backdrop:bg-diwa-dark-blue/35 lg:hidden"
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close the Sidebar"
          aria-expanded
          className={`left-69 minimal:hidden ${tabButton}`}
        >
          {paperTab}
          <TbArrowLeft size={24} className="absolute top-1/2 left-3.5 -translate-y-1/2" />
        </button>
        <nav className="torn-side relative flex h-full flex-col overflow-y-auto bg-white pb-6">
          <button
            type="button"
            onClick={close}
            aria-label="Close the Sidebar"
            className="absolute top-4 right-4 hidden size-11 cursor-pointer place-items-center rounded-full bg-diwa-dark-blue/5 hover:bg-diwa-cyan/10 minimal:grid"
          >
            <TbX size={22} />
          </button>
          <div className="flex min-h-21.5 shrink-0 items-center gap-3 border-b-6 border-diwa-gold bg-diwa-dark-blue py-2 pr-6 pl-4.5 minimal:hidden">
            <img src="/favicon.svg" alt="" className="size-14" />
            <span className="board-cut -rotate-3 bg-white p-0.75">
              <span className="board-cut flex items-center gap-1.5 bg-diwa-gold px-3 py-2 font-helvetica text-xl leading-6 font-bold whitespace-nowrap">
                <TbShieldLock size={23} />
                {user.role}
              </span>
            </span>
          </div>
          <div className="grid-paper flex shrink-0 items-center gap-4 border-b-2 border-diwa-dark-blue bg-diwa-cyan/5 minimal:border-b-0 pt-5 pr-6.5 pb-5.5 pl-5 minimal:bg-transparent minimal:bg-none! minimal:pt-6 minimal:pb-1">
            <span className="brutal brutal-offset-3 block shrink-0 rounded-lg bg-wood p-1.5 minimal:bg-transparent minimal:p-0 minimal:shadow-none!">
              <span
                aria-hidden="true"
                style={{ backgroundImage: `url(${avatar})` }}
                className="portrait block size-15 rounded-xs minimal:size-14"
              />
            </span>
            <span className="min-w-0">
              <b className="block font-helvetica text-2xl wrap-break-word">{user.name.split(" ")[0]}</b>
              <span className="hidden text-diwa-dark-blue/75 capitalize minimal:block">{user.role.toLowerCase()}</span>
            </span>
          </div>
          <p className="taped-note relative mt-9 mr-9 ml-6 bg-white minimal:mx-5 minimal:mt-5 minimal:bg-diwa-dark-blue/5 minimal:px-4 minimal:py-3 minimal:text-left minimal:shadow-none">
            This is a test demo so there's not much you can find here.
          </p>
        </nav>
        {tornEdge("open", "inset-y-0 left-69 h-full minimal:hidden", "fill-none")}
      </dialog>
    </>
  )
}