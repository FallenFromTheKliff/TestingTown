import { TbX } from "react-icons/tb";

import { VILLAGERS, catalogOf } from "../../data/townData";
import { assetOf } from "../../engine/grid/catalog";
import { townStyles } from "../../utils/styles";

import type { CSSProperties } from "react";
import type { Theme } from "../../engine/contract/bundle";

interface VillagerCardProps {
  id: string;
  theme: Theme;
  flipped: boolean;
  style: CSSProperties;
  present: string[];
  onPick: (id: string) => void;
  onClose: () => void;
}

export default function VillagerCard({ id, theme, flipped, style, present, onPick, onClose }: VillagerCardProps) {
  const { name, role } = VILLAGERS[id];
  const friends = VILLAGERS[id].friends.filter((friend) => present.includes(friend));

  return (
    <aside
      aria-label={name}
      style={style}
      className="brutal brutal-offset-6 pointer-events-auto absolute w-82.5 rounded-xl bg-white p-5 max-md:top-auto! max-md:right-5! max-md:bottom-5! max-md:left-4! max-md:w-auto max-md:transform-none!"
    >
      <span
        aria-hidden="true"
        className={`absolute top-[calc(50%-var(--shift))] size-5 -translate-y-1/2 border-b-2 border-l-2 border-diwa-dark-blue bg-white minimal:border-0 max-md:hidden ${flipped ? "-right-2.75 rotate-225" : "-left-2.75 rotate-45"}`}
      />
      <button type="button" onClick={onClose} aria-label="Close" className={`${townStyles.close} absolute top-2.5 right-2.5`}>
        <TbX size={22} />
      </button>
      <div className="flex items-center gap-3.5 pr-10">
        <span
          aria-hidden="true"
          style={{ backgroundImage: `url(${assetOf(catalogOf(theme), id).src})` }}
          className="portrait block shrink-0 size-19 rounded-xl"
        />
        <div>
          <h2 className="font-helvetica text-xl/tight font-bold">{name}</h2>
          <p className="mt-1 text-diwa-dark-blue/75">{role}</p>
        </div>
      </div>
      <h3 className="mt-4 mb-2 font-helvetica text-xs font-bold">FRIENDS</h3>
      <div className="flex gap-2.5">
        {friends.map((friend) => (
          <button
            key={friend}
            type="button"
            onClick={() => onPick(friend)}
            className="flex flex-1 cursor-pointer items-center gap-2 rounded-2xl border-2 border-diwa-dark-blue p-1.5 minimal:border-transparent minimal:bg-diwa-dark-blue/5 font-helvetica text-sm font-bold hover:bg-diwa-cyan/10"
          >
            <span
              aria-hidden="true"
              style={{ backgroundImage: `url(${assetOf(catalogOf(theme), friend).src})` }}
              className="portrait block shrink-0 size-11.5 rounded-lg"
            />
            {VILLAGERS[friend].name.split(" ")[0]}
          </button>
        ))}
      </div>
    </aside>
  )
}