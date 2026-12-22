import { useEffect, useState } from "react";

const KEY = "detached-town-animations";
const WALK_AFTER = 2000;

const loadChoice = () => {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
};

const saveChoice = (animated: boolean) => {
  try {
    localStorage.setItem(KEY, animated ? "on" : "off");
  } catch {
    return;
  }
};

export default function useAnimations(loaded: boolean) {
  const [animated, setAnimated] = useState(loadChoice);
  const [walking, setWalking] = useState(false);

  const toggle = () => {
    setAnimated(!animated);
    saveChoice(!animated);
  };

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