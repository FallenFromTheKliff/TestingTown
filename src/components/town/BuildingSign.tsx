import { TbArrowRight, TbCheck, TbExternalLink, TbX } from "react-icons/tb";

import { BUILDINGS } from "../../data/townData";
import { townStyles } from "../../utils/styles";

import type { CSSProperties } from "react";

const boards = [
  { kind: "max-md:hidden", shade: "M36 8H340V92H36L4 50Z", front: "M34 0H336V84H34L0 42Z", grain: "M50 20H318M60 64H296" },
  { kind: "md:hidden", shade: "M6 8H340V92H6Z", front: "M0 0H335V84H0Z", grain: "M18 20H318M28 64H296" }
];

interface BuildingSignProps {
  id: string;
  name: string;
  flipped: boolean;
  style: CSSProperties;
  onClose: () => void;
}

export default function BuildingSign({ id, name, flipped, style, onClose }: BuildingSignProps) {
  const { tag, does, heading, crumbs, visit } = BUILDINGS[id];
  const label = name.toUpperCase();

  return (
    <aside
      aria-label={name}
      style={style}
      className="pointer-events-auto absolute w-82.5 max-md:top-auto! max-md:right-5! max-md:bottom-5! max-md:left-4! max-md:w-auto max-md:transform-none!"
    >
      <div className={`relative z-2 h-23 minimal:hidden ${flipped ? "md:-mr-4.5 md:ml-2" : "md:mr-2 md:-ml-4.5"}`}>
        {boards.map(({ kind, shade, front, grain }) => (
          <svg
            key={kind}
            aria-hidden="true"
            viewBox="0 0 340 92"
            preserveAspectRatio="none"
            strokeWidth="2"
            strokeLinejoin="round"
            className={`absolute inset-0 size-full overflow-visible stroke-diwa-dark-blue ${kind} ${flipped ? "md:-scale-x-100" : ""}`}
          >
            <path d={shade} vectorEffect="non-scaling-stroke" className="fill-wood-shade" />
            <path d={front} vectorEffect="non-scaling-stroke" className="fill-wood" />
            <path d={grain} vectorEffect="non-scaling-stroke" className="stroke-wood-dark" />
          </svg>
        ))}
        {["left-3", "right-3"].map((side) => (
          <span
            key={side}
            aria-hidden="true"
            className={`absolute top-9 size-2 rounded-full border-2 border-diwa-dark-blue bg-diwa-light-gray md:hidden ${side}`}
          />
        ))}
        <h2
          className={`relative flex h-21 items-center justify-center font-helvetica text-2xl font-bold whitespace-nowrap text-white ${flipped ? "md:pr-9 md:pl-1" : "md:pr-1 md:pl-9"}`}
        >
          <span className="title-outline">{name}</span>
        </h2>
      </div>
      <div aria-hidden="true" className="flex h-4 justify-between px-14 minimal:hidden">
        <span className="w-2 border-x-2 border-diwa-dark-blue bg-wood-light" />
        <span className="w-2 border-x-2 border-diwa-dark-blue bg-wood-light" />
      </div>
      <div className="brutal brutal-offset-6 relative flex flex-col rounded-xl bg-white p-4.5 minimal:rounded-2xl minimal:p-5">
        <button type="button" onClick={onClose} aria-label="Close" className={`${townStyles.close} absolute top-2.5 right-2.5`}>
          <TbX size={22} />
        </button>
        <p className="pr-9 font-helvetica text-sm font-bold minimal:-order-2 minimal:text-xs minimal:tracking-widest minimal:text-diwa-light-blue minimal:uppercase">
          {tag}
        </p>
        <h2 className="hidden font-helvetica text-2xl font-bold minimal:-order-1 minimal:block">{name}</h2>
        <p className="mt-2 text-sm/normal md:pr-6">{does}</p>
        <h3 className="mt-4 mb-2.5 border-t-2 border-dashed border-diwa-dark-blue/35 pt-3.5 font-helvetica text-xs font-bold minimal:border-0 minimal:pt-0">
          {heading}
        </h3>
        <ul className="flex flex-wrap gap-x-4.5 gap-y-2">
          {crumbs.map((crumb) => (
            <li
              key={crumb}
              className="flex items-center gap-2 minimal:rounded-md minimal:bg-diwa-dark-blue/5 minimal:px-2.5 minimal:py-1 minimal:text-sm"
            >
              <span
                aria-hidden="true"
                className="grid size-5.5 place-items-center rounded-md border-2 border-diwa-dark-blue bg-diwa-gold minimal:hidden"
              >
                <TbCheck size={16} strokeWidth={4} />
              </span>
              {crumb}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className={`${townStyles.signPill} brutal brutal-interactive w-full cursor-pointer bg-diwa-orange minimal:bg-diwa-dark-blue minimal:text-white`}
        >
          {visit ? (
            <>
              VISIT {label}
              <TbExternalLink size={22} />
            </>
          ) : (
            <>
              ENTER {label}
              <TbArrowRight size={22} />
            </>
          )}
        </button>
      </div>
    </aside>
  )
}