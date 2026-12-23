import { useState, type CSSProperties, type RefObject } from "react";

import { catalog, catalogOf } from "../data/townData";
import { isBuilding } from "../engine/grid/catalog";
import useCrowd from "../engine/npc/useCrowd";
import { anchorOnMap, mapBox, spriteBox } from "../engine/renderer/projection";

import type { Placement, Theme, Town } from "../engine/contract/bundle";
import type { Camera } from "../engine/input/camera";

const PHONE_WIDTH = 768;
const CARD_WIDTH = 346;
const CARD_GAP = 14;
const SIGN_HALF = 258;
const VILLAGER_HALF = 120;
const EDGE = 24;
const BUTTONS_EDGE = 130;
const GEAR_EDGE = 84;

interface PopupOptions {
  town?: Town;
  theme: Theme;
  camera: Camera;
  frame: RefObject<HTMLDivElement | null>;
  walking: boolean;
}

export default function usePopup({ town, theme, camera, frame, walking }: PopupOptions) {
  const [picked, setPicked] = useState<Placement | null>(null);
  const [{ flipped, shift }, setCard] = useState({ flipped: false, shift: 0 });
  const { spotOf } = useCrowd({ town, catalog, camera, frame, walking, held: picked?.id ?? null });

  const pick = (id: string) => {
    const map = frame.current?.querySelector("svg");
    const found = town?.objects.find((item) => item.id === id);
    if (!town || !found || !frame.current || !map) return;

    const object = { ...found, ...spotOf(id) };
    const view = camera.get();
    const { width, cx, cy } = mapBox(town);
    const { clientWidth, clientHeight } = frame.current;
    const unit = map.getBoundingClientRect().width / width / view.zoom;
    const box = spriteBox(catalogOf(theme), object, town.custom);
    const x = (box.left - cx) * view.zoom;
    const y = (box.bottom - box.height / 2 - cy) * view.zoom;
    setPicked(object);
    if (clientWidth < PHONE_WIDTH) return camera.set({ ...view, x: -x, y: -y - (clientHeight * 0.21) / unit });

    const need = (box.width / 2 + CARD_GAP) * view.zoom * unit + CARD_WIDTH + CARD_GAP;
    const half = isBuilding(catalog, object.asset) ? SIGN_HALF : VILLAGER_HALF;
    const from = clientWidth / 2 + (x + view.x) * unit;
    const flips = from > clientWidth / 2 + 40;
    const to = flips ? Math.max(need, from) : Math.min(clientWidth - need, from);
    const middle = clientHeight / 2 + (y + view.y) * unit;
    const isNearButtons = flips ? to - need < 250 : to + need > clientWidth - 230;
    const isUnderGear = !flips && to + need > clientWidth - 100;
    const top = (flips && to - need < 170 ? BUTTONS_EDGE : isUnderGear ? GEAR_EDGE : EDGE) + half;
    const bottom = clientHeight - (isNearButtons ? BUTTONS_EDGE : EDGE) - half;
    camera.set({ ...view, x: (to - clientWidth / 2) / unit - x });
    setCard({ flipped: flips, shift: Math.round(Math.max(top, Math.min(bottom, middle)) - middle) });
  };

  const styleOf = () => {
    if (!town || !picked) return {};
    const { left, bottom, width, height } = spriteBox(catalogOf(theme), picked, town.custom);
    const gap = (width / 2 + CARD_GAP) * (flipped ? -1 : 1);
    return {
      ...anchorOnMap(town, left + gap, bottom - height / 2),
      "--shift": `${shift}px`,
      transform: `translate(${flipped ? "-100%" : "0%"}, calc(-50% + var(--shift)))`
    } as CSSProperties;
  };

  return { picked, flipped, style: styleOf(), pick, close: () => setPicked(null) };
}