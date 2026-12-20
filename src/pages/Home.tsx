import { useEffect, useRef, useState, type CSSProperties } from "react";
import { motion, type Variants } from "motion/react";
import { TbChevronUp, TbHammer } from "react-icons/tb";

import { transitions } from "../animations/transitions";
import { demoUser as user, menuOptions } from "../data/navInfo";
import { BUILDINGS, VILLAGERS, assetOf, avatarOf, doorOf, homeView, loadTown, mapBox, opensFor, spriteBox, type Placement, type Theme, type Town } from "../data/townData";
import { menuItem, townClouds } from "../utils/styles";

import Clouds from "../components/ui/Clouds";
import Sidebar from "../components/layout/Sidebar";
import BuildingSign from "../components/town/BuildingSign";
import MapZoom from "../components/town/MapZoom";
import TownBuilder from "../components/town/TownBuilder";
import TownMap from "../components/town/TownMap";
import VillagerCard from "../components/town/VillagerCard";

export default function Home() {
  const stage = useRef<HTMLDivElement>(null);
  const [town, setTown] = useState<Town>();
  const [selected, setSelected] = useState<string | null>(null);
  const [popup, setPopup] = useState({ flipped: false, shift: 0 });
  const [view, setView] = useState(homeView);
  const [hinting, setHinting] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [building, setBuilding] = useState(false);
  const [theme, setTheme] = useState<Theme>("neobrutalist");
  const places = town?.objects.filter(({ asset }) => opensFor(asset, user.role)) ?? [];
  const people = town?.objects.filter(({ asset }) => asset in VILLAGERS) ?? [];
  const picked = [...places, ...people].find(({ id }) => id === selected);

  const enter = (variants: Variants) => ({ variants, initial: "hidden", animate: "visible" });
  const close = () => setSelected(null);

  const bounds = town && mapBox(town);

  const anchor = (object: Placement, beside = false): CSSProperties => {
    if (!town || !bounds) return {};
    const { cx, cy } = bounds;
    const { left, bottom, width, height } = spriteBox(object, town.custom);
    const gap = beside ? (width / 2 + 14) * (popup.flipped ? -1 : 1) : 0;
    const x = (left + gap - cx) * view.zoom + view.x;
    const y = (bottom - (beside ? height / 2 : height + 5) - cy) * view.zoom + view.y;
    return { left: `calc(50% + ${x} * var(--unit))`, top: `calc(50% + ${y} * var(--unit))` };
  };
  const popupStyle = picked && { ...anchor(picked, true), "--shift": `${popup.shift}px`, transform: `translate(${popup.flipped ? "-100%" : "0%"}, calc(-50% + var(--shift)))` } as CSSProperties;

  const pick = (id: string) => {
    const object = [...places, ...people].find((item) => item.id === id);
    const map = stage.current?.querySelector("svg");
    if (!town || !bounds || !object || !stage.current || !map) return;
    const { width, cx, cy } = bounds;
    const { clientWidth, clientHeight } = stage.current;
    const unit = map.clientWidth / width / view.zoom;
    const box = spriteBox(object, town.custom);
    const x = (box.left - cx) * view.zoom;
    const y = (box.bottom - box.height / 2 - cy) * view.zoom;
    setSelected(id);
    setHinting(false);
    setMenuOpen(false);
    if (clientWidth < 768) return setView({ ...view, x: -x, y: -y - clientHeight * 0.21 / unit });
    const need = (box.width / 2 + 14) * view.zoom * unit + 360;
    const half = object.asset in BUILDINGS ? 258 : 120;
    const from = clientWidth / 2 + (x + view.x) * unit;
    const flipped = from > clientWidth / 2 + 40;
    const to = flipped ? Math.max(need, from) : Math.min(clientWidth - need, from);
    const middle = clientHeight / 2 + (y + view.y) * unit;
    const corner = flipped ? to - need < 250 : to + need > clientWidth - 230;
    const top = flipped && to - need < 170 ? 130 : 24;
    setView({ ...view, x: (to - clientWidth / 2) / unit - x });
    setPopup({ flipped, shift: Math.round(Math.max(top + half, Math.min(clientHeight - (corner ? 130 : 24) - half, middle)) - middle) });
  };

  useEffect(() => {
    loadTown().then(setTown);
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setSelected(null);
      setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  return (
    <main data-theme={theme} className="fixed inset-0 overflow-hidden bg-linear-to-b from-diwa-light-blue to-diwa-blue font-franklin text-diwa-dark-blue">
      <title>DLT | Builder Test</title>
      <h1 className="sr-only">DLT | Builder Test</h1>
      <div inert={building} className="contents">
        <motion.div {...enter(transitions.fade({ duration: 0.8, delay: 0.8 }))} className="absolute inset-0">
          <Clouds positions={townClouds} />
        </motion.div>
        {town ? !building && (
          <TownMap
            ref={stage}
            town={town}
            theme={theme}
            role={user.role}
            visitor={picked && picked.asset in BUILDINGS ? { ...doorOf(picked), src: avatarOf(user) } : null}
            groundIn={enter(transitions.slide({ direction: "down", distance: 4, duration: 0.8, delay: 0.2 }))}
            objectsIn={enter(transitions.fade({ duration: 0.8, delay: 0.35 }))}
            view={view}
            onView={setView}
            selected={selected}
            spotlight={places.some(({ id }) => id === selected)}
            onObject={(id) => places.some((place) => place.id === id) || id in VILLAGERS ? pick(id) : close()}
            onTile={close}
            className="inset-0 z-3 [--map-width:270cqw] md:[--map-width:150cqw] lg:[--map-width:98cqw]"
            labels={(
              <motion.div {...enter(transitions.slide({ direction: "down", distance: 2, delay: 0.6 }))} className="pointer-events-none absolute inset-0">
                {places.map((place) => {
                  const { icon: Icon } = BUILDINGS[place.asset];
                  const current = place.id === selected;
                  return (
                    <button key={place.id} type="button" onClick={() => pick(place.id)} style={anchor(place)} className={`brutal pointer-events-auto absolute flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-1.5 rounded-lg py-1 pr-2.5 pl-1.5 font-helvetica text-xs font-bold whitespace-nowrap hover:bg-diwa-gold focus-visible:bg-diwa-gold focus-visible:outline-none minimal:rounded-md minimal:hover:bg-diwa-cyan/15 minimal:focus-visible:bg-diwa-cyan/15 ${current ? "z-1 bg-diwa-gold minimal:bg-diwa-dark-blue! minimal:text-white" : "bg-white"} ${picked && picked.asset in BUILDINGS && !current ? "brightness-55 minimal:brightness-90" : ""}`}>
                      <Icon size={16} />
                      {assetOf(place.asset, town.custom).name.replace("Diwa ", "")}
                    </button>
                  )
                })}
              </motion.div>
            )}
          >
            {picked && popupStyle && (
              <div className="pointer-events-none absolute inset-0 z-6">
                {picked.asset in BUILDINGS
                  ? <BuildingSign key={selected} id={picked.asset} name={assetOf(picked.asset, town.custom).name} flipped={popup.flipped} style={popupStyle} onClose={close} />
                  : <VillagerCard key={selected} id={picked.asset} flipped={popup.flipped} style={popupStyle} present={people.map(({ id }) => id)} onPick={pick} onClose={close} />}
              </div>
            )}
          </TownMap>
        ) : <p className="taped-note bg-white absolute top-1/2 left-1/2 -translate-1/2">Building the town...</p>}
        <motion.div {...enter(transitions.slide({ direction: "left", delay: 0.6 }))} className="pointer-events-none fixed inset-y-0 left-0 z-5 w-13 lg:hidden [&_dialog]:pointer-events-auto">
          <Sidebar user={user} className={picked ? "max-md:hidden" : ""} />
        </motion.div>
        <motion.div {...enter(transitions.slide({ direction: "left", distance: 40, delay: 0.6 }))} className="absolute bottom-6.5 left-6.5 z-4 max-lg:hidden">
          {menuOpen && (
            <div className="brutal absolute bottom-full left-0 mb-3.5 w-50 overflow-hidden rounded-xl bg-white font-helvetica text-sm font-bold">
              {menuOptions.map(({ label, icon: Icon }) => <button key={label} type="button" onClick={() => setMenuOpen(false)} className={menuItem}><Icon size={20} />{label}</button>)}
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
        </motion.div>
        <motion.div {...enter(transitions.slide({ direction: "right", distance: 15, delay: 0.6 }))} className="pointer-events-none absolute inset-0 z-4 *:pointer-events-auto">
          <button type="button" role="switch" aria-checked={theme === "minimalist"} onClick={() => setTheme(theme === "minimalist" ? "neobrutalist" : "minimalist")} className="group brutal brutal-interactive absolute top-6.5 right-7 flex h-11 cursor-pointer items-center gap-2.5 rounded-full bg-white pr-4 pl-1.5 font-helvetica text-sm font-bold max-md:top-4.5 max-md:right-4.5">
            <span aria-hidden="true" className="flex h-8 w-13 items-center rounded-full border-2 border-diwa-dark-blue bg-diwa-light-gray px-0.5 group-aria-checked:bg-diwa-cyan minimal:h-7 minimal:w-12 minimal:border-0 minimal:px-1">
              <span className="size-6 rounded-full border-2 border-diwa-dark-blue bg-white group-aria-checked:translate-x-5 minimal:size-5 minimal:border-0" />
            </span>
            MINIMALIST
          </button>
          <MapZoom view={view} onView={setView} className={`right-7 bottom-7 max-md:right-4.5 max-md:bottom-4.5 max-md:flex-col ${picked ? "max-md:hidden" : ""}`} />
          <button type="button" disabled={!town} onClick={() => { close(); setMenuOpen(false); setBuilding(true); }} className={`brutal brutal-interactive absolute right-7 bottom-23 flex h-12.5 cursor-pointer items-center gap-2.5 rounded-full bg-diwa-orange px-5.5 font-helvetica font-bold max-md:right-auto max-md:bottom-6 max-md:left-7.5 ${picked ? "max-md:hidden minimal:max-lg:hidden" : ""}`}>
            <TbHammer size={22} />
            EDIT TOWN
          </button>
        </motion.div>
        {hinting && town && (
          <motion.div {...enter(transitions.slide({ direction: "down", distance: 40, delay: 0.7 }))} className="pointer-events-none absolute bottom-7 left-1/2 z-4 w-max -translate-x-1/2 pt-4 max-md:w-auto max-md:right-21 max-md:bottom-26 max-md:left-7.5 max-md:translate-x-0">
            <p className="taped-note pointer-events-auto relative bg-white whitespace-nowrap max-md:whitespace-normal">Pick a building to see what is inside</p>
          </motion.div>
        )}
      </div>
      {building && town && <TownBuilder town={town} theme={theme} onClose={() => setBuilding(false)} onChange={setTown} />}
    </main>
  )
}