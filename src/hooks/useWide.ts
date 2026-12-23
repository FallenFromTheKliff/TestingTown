import { useSyncExternalStore } from "react";

const query = window.matchMedia("(min-width: 48rem)");

const subscribe = (listener: () => void) => {
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};

export default function useWide() {
  return useSyncExternalStore(subscribe, () => query.matches);
}