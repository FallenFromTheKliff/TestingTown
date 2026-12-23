import { useSyncExternalStore } from "react";

const KEY = "detached-town-settings";
const BENCHMARK = { memory: 4, cores: 4 };
const FULL = { walking: true, clouds: true, animations: true, outlines: true };
const LIGHTWEIGHT = { walking: false, clouds: false, animations: false, outlines: false };

export type Part = keyof typeof FULL;
export type Settings = Record<Part | "arrows" | "tips" | "speed", boolean>;

const load = (): Settings => {
  const { deviceMemory = 0, hardwareConcurrency } = navigator as Navigator & { deviceMemory?: number };
  const isFast = deviceMemory >= BENCHMARK.memory && hardwareConcurrency >= BENCHMARK.cores;
  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  const start = { ...(isFast ? FULL : LIGHTWEIGHT), arrows: isTouch, tips: false, speed: false };
  try {
    return { ...start, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return start;
  }
};

let settings = load();
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const changeSettings = (change: Partial<Settings>) => {
  settings = { ...settings, ...change };
  listeners.forEach((listener) => listener());
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    return;
  }
};

export const setLightweight = (on: boolean) => changeSettings(on ? LIGHTWEIGHT : FULL);
export const isLightweight = ({ walking, clouds, animations, outlines }: Settings) => !(walking || clouds || animations || outlines);

export const useSettings = () => useSyncExternalStore(subscribe, () => settings);