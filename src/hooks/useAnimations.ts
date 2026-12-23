import { useEffect, useState } from "react";

import useSavedSwitch from "./useSavedSwitch";

const WALK_AFTER = 2000;

export default function useAnimations(loaded: boolean) {
  const [animated, toggle] = useSavedSwitch("detached-town-animations");
  const [walking, setWalking] = useState(false);

  useEffect(() => {
    if (!loaded || !animated) return;
    const timer = window.setTimeout(() => setWalking(true), WALK_AFTER);
    return () => {
      window.clearTimeout(timer);
      setWalking(false);
    };
  }, [loaded, animated]);

  return { animated, walking, toggle };
}