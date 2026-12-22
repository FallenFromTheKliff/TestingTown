import { useState } from "react";

const KEY = "detached-town-animations";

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

export default function useAnimations() {
  const [animated, setAnimated] = useState(loadChoice);

  const toggle = () => {
    setAnimated(!animated);
    saveChoice(!animated);
  };

  return { animated, toggle };
}