import { TbSettings, TbUser } from "react-icons/tb";

import type { User } from "../types/authTypes";

export const demoUser: User = { id: 4, name: "Dante Ong", role: "ADMIN" };

export const menuOptions = [
  { label: "Profile", icon: TbUser },
  { label: "Settings", icon: TbSettings }
];