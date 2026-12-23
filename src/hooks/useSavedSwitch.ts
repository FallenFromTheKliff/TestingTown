import { useState } from "react";

const load = (key: string, fallback: boolean) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? saved === "on" : fallback;
  } catch {
    return fallback;
  }
};

const save = (key: string, on: boolean) => {
  try {
    localStorage.setItem(key, on ? "on" : "off");
  } catch {
    return;
  }
};

export default function useSavedSwitch(key: string, fallback = false) {
  const [on, setOn] = useState(() => load(key, fallback));

  const toggle = () => {
    setOn(!on);
    save(key, !on);
  };

  return [on, toggle] as const;
}