import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Variants } from "motion/react";
import * as m from "motion/react-m";
import { TbArrowsMove, TbBulb, TbChevronUp, TbGauge, TbHammer, TbPalette, TbWalk } from "react-icons/tb";

import { transitions } from "../animations/transitions";
import { demoUser as user } from "../data/navInfo";
import { BUILDINGS, avatarOf, catalog, loadTown } from "../data/townData";
import { isBuilding, isVillager } from "../engine/grid/catalog";
import { doorOf } from "../engine/grid/walking";
import useCamera from "../engine/input/useCamera";
import useCrowd from "../engine/npc/useCrowd";
import { anchorOnMap, mapBox, spriteBox } from "../engine/renderer/projection";
import TownMap from "../engine/renderer/TownMap";
import { menuItem, townClouds } from "../utils/styles";
import useAnimations from "../hooks/useAnimations";
import useSavedSwitch from "../hooks/useSavedSwitch";

import type { Placement, Theme, Town } from "../engine/contract/bundle";

import ConfirmModal from "../components/ui/ConfirmModal";
import SwitchMenu from "../components/ui/SwitchMenu";
import Clouds from "../components/ui/Clouds";
import Sidebar from "../components/layout/Sidebar";
import BuildingSign from "../components/town/BuildingSign";
import MapArrows from "../components/town/MapArrows";
import MapZoom from "../components/town/MapZoom";
import SpeedDisplay from "../components/town/SpeedDisplay";
import TownBuilder from "../components/builder/TownBuilder";
import VillagerCard from "../components/town/VillagerCard";

const isTouch = window.matchMedia("(pointer: coarse)").matches;

export default function Home() {
  const frame = useRef<HTMLDivElement>(null);
  const camera = useCamera();
  const [town, setTown] = useState<Town>();
  const { animated, walking, toggle } = useAnimations(Boolean(town));
  const [picked, setPicked] = useState<Placement | null>(null);
  const [popup, setPopup] = useState({ flipped: false, shift: 0 });
  const [hinting, setHinting] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [building, setBuilding] = useState(false);
  const [asking, setAsking] = useState(false);
  const [timing, setTiming] = useState(false);
  const [showArrows, toggleArrows] = useSavedSwitch("detached-town-arrows", isTouch);
  const [showTips, toggleTips] = useSavedSwitch("detached-town-tips");
  const [theme, setTheme] = useState<Theme>("neobrutalist");
  const places = town?.objects.filter(({ asset }) => isBuilding(catalog, asset)) ?? [];
  const people = town?.objects.filter(({ asset }) => isVillager(catalog, asset)) ?? [];
  const isBuildingPicked = picked && isBuilding(catalog, picked.asset);
  const { spotOf } = useCrowd({ town, catalog, camera, frame, animated, walking: walking && !building, held: picked?.id ?? null });

  const enter = (variants: Variants) => ({ variants, initial: animated ? "hidden" : false, animate: "visible" });
  const close = () => setPicked(null);

  const switches = [
    { label: "Animations", icon: TbWalk, on: animated, onPress: () => { close(); setMenuOpen(false); setAsking(true); } },
    { label: "Speed Display", icon: TbGauge, on: timing, onPress: () => setTiming(!timing) },
    { label: "Arrow Buttons", icon: TbArrowsMove, on: showArrows, onPress: toggleArrows },
    { label: "Tips", icon: TbBulb, on: showTips, onPress: () => { setHinting(true); toggleTips(); } },
    { label: "Minimalist UI", icon: TbPalette, on: theme === "minimalist", onPress: () => setTheme(theme === "minimalist" ? "neobrutalist" : "minimalist") }
  ];

  const labelStyle = (object: Placement) => {
    if (!town) return {};
    const { left, bottom, height } = spriteBox(catalog, object, town.custom);
    return anchorOnMap(town, left, bottom - height - 5);
  };
  const popupStyle = () => {
    if (!town || !picked) return {};
    const { left, bottom, width, height } = spriteBox(catalog, picked, town.custom);
    const gap = (width / 2 + 14) * (popup.flipped ? -1 : 1);
    return { ...anchorOnMap(town, left + gap, bottom - height / 2), "--shift": `${popup.shift}px`, transform: `translate(${popup.flipped ? "-100%" : "0%"}, calc(-50% + var(--shift)))` } as CSSProperties;
  };

  const pick = (id: string) => {
    const found = [...places, ...people].find((item) => item.id === id);
    const object = found && { ...found, ...spotOf(id) };
    const map = frame.current?.querySelector("svg");
    if (!town || !object || !frame.current || !map) return;
    const view = camera.get();
    const { width, cx, cy } = mapBox(town);
    const { clientWidth, clientHeight } = frame.current;
    const unit = map.getBoundingClientRect().width / width / view.zoom;
    const box = spriteBox(catalog, object, town.custom);
    const x = (box.left - cx) * view.zoom;
    const y = (box.bottom - box.height / 2 - cy) * view.zoom;
    setPicked(object);
    setHinting(false);
    setMenuOpen(false);
    if (clientWidth < 768) return camera.set({ ...view, x: -x, y: -y - clientHeight * 0.21 / unit });
    const need = (box.width / 2 + 14) * view.zoom * unit + 360;
    const half = isBuilding(catalog, object.asset) ? 258 : 120;
    const from = clientWidth / 2 + (x + view.x) * unit;
    const flipped = from > clientWidth / 2 + 40;
    const to = flipped ? Math.max(need, from) : Math.min(clientWidth - need, from);
    const middle = clientHeight / 2 + (y + view.y) * unit;
    const corner = flipped ? to - need < 250 : to + need > clientWidth - 230;
    const top = flipped && to - need < 170 ? 130 : 24;
    camera.set({ ...view, x: (to - clientWidth / 2) / unit - x });
    setPopup({ flipped, shift: Math.round(Math.max(top + half, Math.min(clientHeight - (corner ? 130 : 24) - half, middle)) - middle) });
  };

  useEffect(() => {
    loadTown().then(setTown);
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setPicked(null);
      setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  return (
    <main key={String(animated)} data-theme={theme} data-animated={animated} className="fixed inset-0 overflow-hidden bg-linear-to-b from-diwa-light-blue to-diwa-blue font-franklin text-diwa-dark-blue">
      <title>DLT | Builder Test</title>
      <div className={building ? "hidden" : "contents"}>
        <m.div {...enter(transitions.fade({ duration: 0.8, delay: 0.8 }))} className="absolute inset-0">
          <Clouds positions={townClouds} />
        </m.div>
        {town ? (
          <TownMap
            frame={frame}
            town={town}
            catalog={catalog}
            theme={theme}
            visitor={isBuildingPicked ? { ...doorOf(picked), src: avatarOf(user) } : null}
            groundIn={enter(transitions.slide({ direction: "down", distance: 4, duration: 0.8, delay: 0.2 }))}
            objectsIn={enter(transitions.fade({ duration: 0.8, delay: 0.35 }))}
            camera={camera}
            selected={picked?.id}
            spotlight={Boolean(isBuildingPicked)}
            onObject={pick}
            onTile={close}
            className="inset-0 z-3 [--map-width:270cqw] md:[--map-width:150cqw] lg:[--map-width:98cqw]"
            labels={(
              <m.div {...enter(transitions.slide({ direction: "down", distance: 2, delay: 0.6 }))} className="pointer-events-none absolute inset-0">
                {places.map((place) => {
                  const { icon: Icon } = BUILDINGS[place.asset];
                  const current = place.id === picked?.id;
                  return (
                    <button key={place.id} type="button" onClick={() => pick(place.id)} style={labelStyle(place)} className={`brutal pointer-events-auto absolute flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-1.5 rounded-lg py-1 pr-2.5 pl-1.5 font-helvetica text-xs font-bold whitespace-nowrap hover:bg-diwa-gold focus-visible:bg-diwa-gold focus-visible:outline-none minimal:rounded-md minimal:hover:bg-diwa-cyan/15 minimal:focus-visible:bg-diwa-cyan/15 ${current ? "z-1 bg-diwa-gold minimal:bg-diwa-dark-blue! minimal:text-white" : "bg-white"} ${isBuildingPicked && !current ? "brightness-55 minimal:brightness-90" : ""}`}>
                      <Icon size={16} />
                      {spriteBox(catalog, place, town.custom).name.replace("Diwa ", "")}
                    </button>
                  )
                })}
              </m.div>
            )}
          >
            {picked && (isBuildingPicked
              ? <BuildingSign key={picked.id} id={picked.asset} name={spriteBox(catalog, picked, town.custom).name} flipped={popup.flipped} style={popupStyle()} onClose={close} />
              : <VillagerCard key={picked.id} id={picked.asset} flipped={popup.flipped} style={popupStyle()} present={people.map(({ id }) => id)} onPick={pick} onClose={close} />)}
          </TownMap>
        ) : <p className="taped-note bg-white absolute top-1/2 left-1/2 -translate-1/2">Building the town...</p>}
        <m.div {...enter(transitions.slide({ direction: "left", delay: 0.6 }))} className="pointer-events-none fixed inset-y-0 left-0 z-5 w-13 lg:hidden [&_dialog]:pointer-events-auto">
          <Sidebar user={user} switches={switches} className={picked ? "max-md:hidden" : ""} />
        </m.div>
        <m.div {...enter(transitions.slide({ direction: "left", distance: 40, delay: 0.6 }))} className="absolute bottom-6.5 left-6.5 z-4 max-lg:hidden">
          {menuOpen && (
            <div className="brutal absolute bottom-full left-0 mb-3.5 w-60 overflow-hidden rounded-xl bg-white font-helvetica text-sm font-bold">
              <SwitchMenu switches={switches} className={menuItem} />
            </div>
          )}
          <button type="button" onClick={() => { setMenuOpen(!menuOpen); close(); }} aria-label="Open your menu" aria-expanded={menuOpen} className="group flex cursor-pointer items-center focus-visible:outline-none minimal:rounded-full minimal:shadow-[0_1px_3px_rgb(0_55_123/0.16)] minimal:hover:brightness-95 minimal:focus-visible:outline-3 minimal:focus-visible:outline-diwa-cyan">
            <span className="brutal relative z-1 block rounded-lg bg-wood p-2 minimal:rounded-l-full minimal:bg-white minimal:py-1.5 minimal:pr-0 minimal:pl-1.5 minimal:shadow-none!"><span aria-hidden="true" style={{ backgroundImage: `url(${avatarOf(user)})` }} className="portrait block shrink-0 size-18 rounded-xs minimal:size-11" /></span>
            <span className="brutal -ml-1.5 flex items-center gap-3 self-stretch rounded-r-xl bg-white py-2 pr-3 pl-5 text-left group-hover:bg-diwa-gold group-focus-visible:bg-diwa-gold minimal:ml-0 minimal:rounded-r-full minimal:pl-2.5 minimal:shadow-none! minimal:group-hover:bg-white minimal:group-focus-visible:bg-white">
              <span>
                <b className="block font-helvetica text-lg/tight">{user.name.split(" ")[0]}</b>
                <span className="block text-sm capitalize">{user.role.toLowerCase()}</span>
              </span>
              <TbChevronUp size={18} />
            </span>
          </button>
        </m.div>
        <m.div {...enter(transitions.slide({ direction: "right", distance: 15, delay: 0.6 }))} className="pointer-events-none absolute inset-0 z-4 *:pointer-events-auto">
          {showArrows && town && !picked && <MapArrows camera={camera} town={town} className={`inset-4 max-lg:inset-x-6 max-md:[--down:9.5rem] ${timing ? "max-md:[--up:9.5rem]" : ""}`} />}
          <MapZoom camera={camera} className={`right-7 bottom-7 max-md:right-4.5 max-md:bottom-4.5 max-md:flex-col ${picked ? "max-md:hidden" : ""}`} />
          <button type="button" disabled={!town} onClick={() => { close(); setMenuOpen(false); setBuilding(true); }} className={`brutal brutal-interactive absolute right-7 bottom-23 flex h-12.5 cursor-pointer items-center gap-2.5 rounded-full bg-diwa-orange px-5.5 font-helvetica font-bold max-md:right-auto max-md:bottom-6 max-md:left-7.5 ${picked ? "max-md:hidden minimal:max-lg:hidden" : ""}`}>
            <TbHammer size={22} />
            EDIT TOWN
          </button>
        </m.div>
        {showTips && hinting && town && (
          <m.div {...enter(transitions.slide({ direction: "down", distance: 40, delay: 0.7 }))} className={`pointer-events-none absolute left-1/2 z-4 w-max -translate-x-1/2 pt-4 max-md:w-auto max-md:right-21 max-md:bottom-26 max-md:left-7.5 max-md:translate-x-0 ${showArrows ? "bottom-20" : "bottom-7"}`}>
            <p className="taped-note pointer-events-auto relative bg-white whitespace-nowrap max-md:whitespace-normal">Pick a building to see what is inside</p>
          </m.div>
        )}
      </div>
      {timing && !building && <SpeedDisplay camera={camera} town={town} animated={animated} className="top-6.5 left-6.5 max-lg:left-auto max-lg:right-7 max-md:top-4.5 max-md:right-4.5" />}
      <ConfirmModal
        open={asking}
        message={animated ? "Turn off animations?" : "Turn on animations?"}
        description={animated ? "The clouds and villagers will stand still. The town will refresh to apply this." : "The clouds will drift and the villagers will walk around. This can feel slow on older phones and computers. The town will refresh to apply this."}
        confirmText={animated ? "TURN OFF" : "TURN ON"}
        cancelText={animated ? "KEEP ON" : "NOT NOW"}
        onConfirm={() => { setAsking(false); toggle(); }}
        onCancel={() => setAsking(false)}
      />
      {building && town && <TownBuilder town={town} theme={theme} timing={timing} animated={animated} showArrows={showArrows} showTips={showTips} onSave={setTown} onClose={() => setBuilding(false)} />}
    </main>
  )
}