import { useEffect, useRef, type PointerEvent } from "react";
import { TbArrowDown, TbArrowLeft, TbArrowRight, TbArrowUp } from "react-icons/tb";

import { lookAside, lookFar, type Camera, type Direction } from "../../engine/input/camera";
import { useSettings } from "../../settings/performance";

import type { Town } from "../../engine/contract/bundle";

const STEP = 0.2;
const TAP_SPEED = 0.9;
const HOLD_SPEED = 0.54;
const HOLD_AFTER = 300;

const arrows = [
  ["up", TbArrowUp, { x: 0, y: -1 }, "top-(--up,0px) left-1/2 -translate-x-1/2"],
  ["down", TbArrowDown, { x: 0, y: 1 }, "bottom-(--down,0px) left-1/2 -translate-x-1/2"],
  ["left", TbArrowLeft, { x: -1, y: 0 }, "top-1/2 left-0 -translate-y-1/2"],
  ["right", TbArrowRight, { x: 1, y: 0 }, "top-1/2 right-0 -translate-y-1/2"]
] as const;

interface MapArrowsProps {
  camera: Camera;
  town: Town;
  className: string;
}

export default function MapArrows({ camera, town, className }: MapArrowsProps) {
  const { animations } = useSettings();
  const timer = useRef(0);
  const holding = useRef(false);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (holding.current) camera.halt();
    },
    [camera]
  );

  const step = (way: Direction) =>
    camera.glide(
      (_now, end, screen) => lookAside(end, way, (way.x ? screen.width : screen.height) * STEP, town),
      animations ? TAP_SPEED : Infinity,
      true
    );
  const hold = (way: Direction) => {
    holding.current = true;
    if (animations) return camera.glide((now) => lookFar(now, way, town), HOLD_SPEED);
    step(way);
    timer.current = window.setTimeout(() => hold(way), (STEP / HOLD_SPEED) * 1000);
  };
  const press = (e: PointerEvent<HTMLButtonElement>, way: Direction) => {
    if (e.button || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    step(way);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => hold(way), HOLD_AFTER);
  };
  const release = () => {
    window.clearTimeout(timer.current);
    if (holding.current) camera.halt();
    holding.current = false;
  };

  return (
    <div role="group" aria-label="Move the map" className={`pointer-events-none! absolute ${className}`}>
      {arrows.map(([name, Icon, way, place]) => (
        <button
          key={name}
          type="button"
          aria-label={`Move the map ${name}`}
          onPointerDown={(e) => press(e, way)}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
          onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => {
            if (e.detail === 0) step(way);
          }}
          className={`brutal pointer-events-auto absolute grid size-12 cursor-pointer touch-none place-items-center rounded-full bg-white select-none [-webkit-touch-callout:none] hover:bg-diwa-gold focus-visible:bg-diwa-gold focus-visible:outline-none active:bg-diwa-gold minimal:hover:bg-white minimal:hover:brightness-95 minimal:focus-visible:bg-white minimal:focus-visible:outline-3 minimal:focus-visible:outline-diwa-cyan minimal:active:bg-diwa-cyan minimal:active:text-white ${place}`}
        >
          <Icon size={24} />
        </button>
      ))}
    </div>
  )
}