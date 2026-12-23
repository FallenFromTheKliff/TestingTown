import { TbChevronUp } from "react-icons/tb";

import { menuItem } from "../../utils/styles";

import SwitchMenu, { type MenuSwitch } from "../ui/SwitchMenu";

import type { User } from "../../types/authTypes";

const picture =
  "brutal relative z-1 block rounded-lg bg-wood p-2 minimal:rounded-l-full minimal:bg-white minimal:py-1.5 minimal:pr-0 minimal:pl-1.5 minimal:shadow-none!";
const label =
  "brutal -ml-1.5 flex items-center gap-3 self-stretch rounded-r-xl bg-white py-2 pr-3 pl-5 text-left group-hover:bg-diwa-gold group-focus-visible:bg-diwa-gold minimal:ml-0 minimal:rounded-r-full minimal:pl-2.5 minimal:shadow-none! minimal:group-hover:bg-white minimal:group-focus-visible:bg-white";

interface UserMenuProps {
  user: User;
  avatar: string;
  switches: MenuSwitch[];
  open: boolean;
  onToggle: () => void;
}

export default function UserMenu({ user, avatar, switches, open, onToggle }: UserMenuProps) {
  return (
    <>
      {open && (
        <div className="brutal absolute bottom-full left-0 mb-3.5 w-60 overflow-hidden rounded-xl bg-white font-helvetica text-sm font-bold">
          <SwitchMenu switches={switches} className={menuItem} />
        </div>
      )}
      <button
        type="button"
        onClick={onToggle}
        aria-label="Open your menu"
        aria-expanded={open}
        className="group flex cursor-pointer items-center focus-visible:outline-none minimal:rounded-full minimal:shadow-[0_1px_3px_rgb(0_55_123/0.16)] minimal:hover:brightness-95 minimal:focus-visible:outline-3 minimal:focus-visible:outline-diwa-cyan"
      >
        <span className={picture}>
          <span
            aria-hidden="true"
            style={{ backgroundImage: `url(${avatar})` }}
            className="portrait block shrink-0 size-18 rounded-xs minimal:size-11"
          />
        </span>
        <span className={label}>
          <span>
            <b className="block font-helvetica text-lg/tight">{user.name.split(" ")[0]}</b>
            <span className="block text-sm capitalize">{user.role.toLowerCase()}</span>
          </span>
          <TbChevronUp size={18} />
        </span>
      </button>
    </>
  )
}