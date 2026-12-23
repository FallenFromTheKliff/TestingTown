import type { IconType } from "react-icons";

export interface MenuSwitch {
  label: string;
  icon: IconType;
  on: boolean;
  onPress: () => void;
}

interface SwitchMenuProps {
  switches: MenuSwitch[];
  className: string;
}

export default function SwitchMenu({ switches, className }: SwitchMenuProps) {
  return switches.map(({ label, icon: Icon, on, onPress }) => (
    <button key={label} type="button" role="switch" aria-checked={on} onClick={onPress} className={`group ${className}`}>
      <Icon size={20} className="shrink-0" />
      <span className="flex-1 text-left whitespace-nowrap">{label}</span>
      <span
        aria-hidden="true"
        className="flex h-6.5 w-11 shrink-0 items-center rounded-full border-2 border-diwa-dark-blue bg-diwa-light-gray px-0.5 group-aria-checked:bg-diwa-cyan minimal:h-6 minimal:border-0"
      >
        <span className="size-4.5 rounded-full border-2 border-diwa-dark-blue bg-white group-aria-checked:translate-x-4.5 minimal:border-0" />
      </span>
    </button>
  ));
}