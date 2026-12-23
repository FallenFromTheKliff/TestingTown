import { useEffect, useRef, useState } from "react";
import type { Variants } from "motion/react";
import * as m from "motion/react-m";
import { TbArrowsMove, TbBulb, TbGauge, TbHammer, TbPalette, TbWalk } from "react-icons/tb";

import { transitions } from "../animations/transitions";
import { demoUser as user } from "../data/navInfo";
import { BUILDINGS, avatarOf, catalogOf, loadTown } from "../data/townData";
import { isBuilding, isVillager } from "../engine/grid/catalog";
import { doorOf } from "../engine/grid/walking";
import useCamera from "../engine/input/useCamera";
import { anchorOnMap, spriteBox } from "../engine/renderer/projection";
import TownMap from "../engine/renderer/TownMap";
import { townClouds } from "../utils/styles";
import useAnimations from "../hooks/useAnimations";
import usePopup from "../hooks/usePopup";
import useSavedSwitch from "../hooks/useSavedSwitch";

import type { Placement, Theme, Town } from "../engine/contract/bundle";

import ConfirmModal from "../components/ui/ConfirmModal";
import Clouds from "../components/ui/Clouds";
import Sidebar from "../components/layout/Sidebar";
import UserMenu from "../components/layout/UserMenu";
import BuildingSign from "../components/town/BuildingSign";
import MapArrows from "../components/town/MapArrows";
import MapZoom from "../components/town/MapZoom";
import SpeedDisplay from "../components/town/SpeedDisplay";
import TownBuilder from "../components/builder/TownBuilder";
import VillagerCard from "../components/town/VillagerCard";

const isTouch = window.matchMedia("(pointer: coarse)").matches;
const buildingLabel =
  "brutal pointer-events-auto absolute flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-1.5 rounded-lg py-1 pr-2.5 pl-1.5 font-helvetica text-xs font-bold whitespace-nowrap hover:bg-diwa-gold focus-visible:bg-diwa-gold focus-visible:outline-none minimal:rounded-md minimal:hover:bg-diwa-cyan/15 minimal:focus-visible:bg-diwa-cyan/15";
const editButton =
  "brutal brutal-interactive absolute right-7 bottom-23 flex h-12.5 cursor-pointer items-center gap-2.5 rounded-full bg-diwa-orange px-5.5 font-helvetica font-bold max-md:right-auto max-md:bottom-6 max-md:left-7.5";
const hintPlace =
  "pointer-events-none absolute left-1/2 z-4 w-max -translate-x-1/2 pt-4 max-md:right-21 max-md:bottom-26 max-md:left-7.5 max-md:w-auto max-md:translate-x-0";
const askAnimations = {
  on: {
    message: "Turn on animations?",
    description:
      "The clouds will drift and the villagers will walk around. This can feel slow on older phones and computers. The town will refresh to apply this.",
    confirmText: "TURN ON",
    cancelText: "NOT NOW"
  },
  off: {
    message: "Turn off animations?",
    description: "The clouds and villagers will stand still. The town will refresh to apply this.",
    confirmText: "TURN OFF",
    cancelText: "KEEP ON"
  }
};

export default function Home() {
  const frame = useRef<HTMLDivElement>(null);
  const camera = useCamera();
  const [town, setTown] = useState<Town>();
  const { animated, walking, toggle } = useAnimations(Boolean(town));
  const [hinting, setHinting] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [building, setBuilding] = useState(false);
  const [asking, setAsking] = useState(false);
  const [timing, setTiming] = useState(false);
  const [showArrows, toggleArrows] = useSavedSwitch("detached-town-arrows", isTouch);
  const [showTips, toggleTips] = useSavedSwitch("detached-town-tips");
  const [theme, setTheme] = useState<Theme>("neobrutalist");
  const catalog = catalogOf(theme);
  const avatar = avatarOf(user, theme);
  const { picked, flipped, style, pick: openCard, close } = usePopup({ town, theme, camera, frame, animated, walking: walking && !building });
  const places = town?.objects.filter(({ asset }) => isBuilding(catalog, asset)) ?? [];
  const people = town?.objects.filter(({ asset }) => isVillager(catalog, asset)) ?? [];
  const isBuildingPicked = picked && isBuilding(catalog, picked.asset);

  const enter = (variants: Variants) => ({ variants, initial: animated ? "hidden" : false, animate: "visible" });
  const nameOf = (object: Placement) => spriteBox(catalog, object, town?.custom).name;
  const labelStyle = (object: Placement) => {
    if (!town) return {};
    const { left, bottom, height } = spriteBox(catalog, object, town.custom);
    return anchorOnMap(town, left, bottom - height - 5);
  };

  const pick = (id: string) => {
    openCard(id);
    setHinting(false);
    setMenuOpen(false);
  };
  const askFirst = () => {
    close();
    setMenuOpen(false);
    setAsking(true);
  };
  const pressTips = () => {
    setHinting(true);
    toggleTips();
  };
  const openMenu = () => {
    setMenuOpen(!menuOpen);
    close();
  };
  const openBuilder = () => {
    close();
    setMenuOpen(false);
    setBuilding(true);
  };

  const switches = [
    { label: "Animations", icon: TbWalk, on: animated, onPress: askFirst },
    { label: "Speed Display", icon: TbGauge, on: timing, onPress: () => setTiming(!timing) },
    { label: "Arrow Buttons", icon: TbArrowsMove, on: showArrows, onPress: toggleArrows },
    { label: "Tips", icon: TbBulb, on: showTips, onPress: pressTips },
    {
      label: "Minimalist UI",
      icon: TbPalette,
      on: theme === "minimalist",
      onPress: () => setTheme(theme === "minimalist" ? "neobrutalist" : "minimalist")
    }
  ];

  useEffect(() => {
    loadTown().then(setTown);
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [close]);

  const labels = (
    <m.div
      {...enter(transitions.slide({ direction: "down", distance: 2, delay: 0.6 }))}
      className="pointer-events-none absolute inset-0"
    >
      {places.map((place) => {
        const { icon: Icon } = BUILDINGS[place.asset];
        const isCurrent = place.id === picked?.id;
        const tone = isCurrent ? "z-1 bg-diwa-gold minimal:bg-diwa-dark-blue! minimal:text-white" : "bg-white";
        const shade = isBuildingPicked && !isCurrent ? "brightness-55 minimal:brightness-90" : "";
        return (
          <button
            key={place.id}
            type="button"
            onClick={() => pick(place.id)}
            style={labelStyle(place)}
            className={`${buildingLabel} ${tone} ${shade}`}
          >
            <Icon size={16} />
            {nameOf(place).replace("Diwa ", "")}
          </button>
        )
      })}
    </m.div>
  );

  return (
    <main
      key={String(animated)}
      data-theme={theme}
      data-animated={animated}
      className="fixed inset-0 overflow-clip bg-linear-to-b from-diwa-light-blue to-diwa-blue font-franklin text-diwa-dark-blue"
    >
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
            visitor={isBuildingPicked ? { ...doorOf(picked), src: avatar } : null}
            groundIn={enter(transitions.slide({ direction: "down", distance: 4, duration: 0.8, delay: 0.2 }))}
            objectsIn={enter(transitions.fade({ duration: 0.8, delay: 0.35 }))}
            camera={camera}
            selected={picked?.id}
            spotlight={Boolean(isBuildingPicked)}
            onObject={pick}
            onTile={close}
            labels={labels}
            className="inset-0 z-3 [--map-width:270cqw] md:[--map-width:150cqw] lg:[--map-width:98cqw]"
          >
            {picked && isBuildingPicked && (
              <BuildingSign key={picked.id} id={picked.asset} name={nameOf(picked)} flipped={flipped} style={style} onClose={close} />
            )}
            {picked && !isBuildingPicked && (
              <VillagerCard
                key={picked.id}
                id={picked.asset}
                theme={theme}
                flipped={flipped}
                style={style}
                present={people.map(({ id }) => id)}
                onPick={pick}
                onClose={close}
              />
            )}
          </TownMap>
        ) : (
          <p className="taped-note bg-white absolute top-1/2 left-1/2 -translate-1/2">Building the town...</p>
        )}
        <m.div
          {...enter(transitions.slide({ direction: "left", delay: 0.6 }))}
          className="pointer-events-none fixed inset-y-0 left-0 z-5 w-13 lg:hidden [&_dialog]:pointer-events-auto"
        >
          <Sidebar user={user} avatar={avatar} switches={switches} className={picked ? "max-md:hidden" : ""} />
        </m.div>
        <m.div
          {...enter(transitions.slide({ direction: "left", distance: 40, delay: 0.6 }))}
          className="absolute bottom-6.5 left-6.5 z-4 max-lg:hidden"
        >
          <UserMenu user={user} avatar={avatar} switches={switches} open={menuOpen} onToggle={openMenu} />
        </m.div>
        <m.div
          {...enter(transitions.slide({ direction: "right", distance: 15, delay: 0.6 }))}
          className="pointer-events-none absolute inset-0 z-4 *:pointer-events-auto"
        >
          {showArrows && town && !picked && (
            <MapArrows
              camera={camera}
              town={town}
              animated={animated}
              className={`inset-4 max-lg:inset-x-6 max-md:[--down:9.5rem] ${timing ? "max-md:[--up:9.5rem]" : ""}`}
            />
          )}
          <MapZoom
            camera={camera}
            className={`right-7 bottom-7 max-md:right-4.5 max-md:bottom-4.5 max-md:flex-col ${picked ? "max-md:hidden" : ""}`}
          />
          <button
            type="button"
            disabled={!town}
            onClick={openBuilder}
            className={`${editButton} ${picked ? "max-md:hidden minimal:max-lg:hidden" : ""}`}
          >
            <TbHammer size={22} />
            EDIT TOWN
          </button>
        </m.div>
        {showTips && hinting && town && (
          <m.div
            {...enter(transitions.slide({ direction: "down", distance: 40, delay: 0.7 }))}
            className={`${hintPlace} ${showArrows ? "bottom-20" : "bottom-7"}`}
          >
            <p className="taped-note pointer-events-auto relative bg-white whitespace-nowrap max-md:whitespace-normal">
              Pick a building to see what is inside
            </p>
          </m.div>
        )}
      </div>
      {timing && !building && (
        <SpeedDisplay
          camera={camera}
          town={town}
          animated={animated}
          className="top-6.5 left-6.5 max-lg:right-7 max-lg:left-auto max-md:top-4.5 max-md:right-4.5"
        />
      )}
      <ConfirmModal
        {...askAnimations[animated ? "off" : "on"]}
        open={asking}
        onConfirm={() => {
          setAsking(false);
          toggle();
        }}
        onCancel={() => setAsking(false)}
      />
      {building && town && (
        <TownBuilder
          town={town}
          theme={theme}
          timing={timing}
          animated={animated}
          showArrows={showArrows}
          showTips={showTips}
          onSave={setTown}
          onClose={() => setBuilding(false)}
        />
      )}
    </main>
  )
}