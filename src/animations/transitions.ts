import type { Easing, Variants } from "motion/react";

export type Direction = "up" | "down" | "left" | "right";

export interface TransitionOptions {
  duration?: number;
  delay?: number;
  ease?: Easing;
}

const defaultEase: Easing = [0.65, 0, 0.35, 1];

export const pace = ({ duration = 0.6, delay = 0, ease = defaultEase }: TransitionOptions = {}) => ({ duration, delay, ease });

const offset = (direction: Direction) => {
  const axis = direction === "up" || direction === "down" ? "Y" : "X";
  const sign = direction === "up" || direction === "left" ? -1 : 1;
  return (value: number) => `translate${axis}(${sign * value}%)`;
};

const fade = (options: TransitionOptions = {}): Variants => ({
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: pace(options) }
});

const slide = ({
  direction = "left",
  distance = 100,
  ...options
}: TransitionOptions & { direction?: Direction; distance?: number } = {}): Variants => {
  const shift = offset(direction);
  return {
    hidden: { opacity: 0, transform: shift(distance) },
    visible: { opacity: 1, transform: shift(0), transitionEnd: { transform: "none" }, transition: pace(options) }
  };
};

export const transitions = { fade, slide };