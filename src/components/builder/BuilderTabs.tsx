import { TbGrid4X4, TbPlus } from "react-icons/tb";

import type { Builder } from "../../hooks/useBuilder";

const tabs = [
  ["add", "Add", TbPlus],
  ["map", "Map & Backup", TbGrid4X4]
] as const;

export default function BuilderTabs({ builder, className }: { builder: Builder; className: string }) {
  const { tab, pickTab } = builder;

  return (
    <div role="tablist" className={`flex gap-6 ${className}`}>
      {tabs.map(([id, label, Icon]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          onClick={() => pickTab(id)}
          className="-mb-0.5 flex h-11 cursor-pointer items-center gap-1.5 border-b-4 border-transparent font-helvetica text-sm font-bold aria-selected:border-diwa-gold minimal:-mb-px minimal:border-b-3 minimal:aria-selected:border-diwa-cyan"
        >
          <Icon size={19} className="minimal:hidden" />
          {label}
        </button>
      ))}
    </div>
  )
}