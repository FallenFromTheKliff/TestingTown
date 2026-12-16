import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { gsap } from "gsap";

import { routeFrom, spawnVillagers, spriteBox, walkGrid, type Placement, type Town } from "../data/townData";

const pace = 0.45;
const rest = 2;
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function useVillagers(town: Town | undefined, stage: RefObject<HTMLDivElement | null>, held: string | null, asleep: boolean) {
  const [crowd, setCrowd] = useState<{ town?: Town; walkers: Placement[] }>({ walkers: [] });
  const spots = useRef(new Map<string, { x: number; y: number }>());
  const nodes = useRef(new Map<string, Element>());
  const walks = useRef(new Map<string, gsap.core.Animation>());
  const stopped = useRef({ held, asleep });

  if (crowd.town !== town) setCrowd({ town, walkers: town ? spawnVillagers(town) : [] });

  const draw = useEffectEvent((id: string) => {
    const spot = spots.current.get(id);
    let node = nodes.current.get(id);
    if (!node?.isConnected) {
      node = stage.current?.querySelector(`[data-walker="${id}"]`) ?? undefined;
      if (node) nodes.current.set(id, node);
    }
    if (!spot || !node) return;
    const { left, bottom } = spriteBox({ id, asset: id, layer: 2, ...spot });
    node.setAttribute("transform", `translate(${left} ${bottom})`);
  });

  const place = (id: string, x: number, y: number) => setCrowd((current) => ({ ...current, walkers: current.walkers.map((walker) => walker.id === id ? { ...walker, x, y } : walker) }));

  const hold = (id: string) => {
    walks.current.get(id)?.pause();
    const spot = spots.current.get(id);
    if (spot) place(id, spot.x, spot.y);
    return spot;
  };

  useLayoutEffect(() => {
    const home = crowd.town;
    const grid = home ? walkGrid(home) : new Set<string>();
    const walkers = home ? spawnVillagers(home, grid) : [];
    spots.current = new Map(walkers.map(({ id, x, y }) => [id, { x, y }]));
    if (!home || calm) return;
    const goals = new Map(walkers.map(({ id, x, y }) => [id, `${x},${y}`]));
    const keep = (id: string, animation: gsap.core.Animation) => {
      walks.current.set(id, animation);
      animation.paused(stopped.current.asleep || stopped.current.held === id);
    };
    const wait = (id: string, delay = rest) => keep(id, gsap.delayedCall(delay, () => walk(id)));
    const walk = (id: string) => {
      const spot = spots.current.get(id)!;
      const start = { ...spot };
      const route = routeFrom(grid, `${start.x},${start.y}`, new Set(goals.values()));
      if (!route.length) return wait(id);
      const end = route.at(-1)!;
      const trip = { at: 0 };
      let step = -1;
      goals.set(id, `${end.x},${end.y}`);
      keep(id, gsap.to(trip, {
        at: route.length,
        duration: route.length * pace,
        ease: "sine.inOut",
        onUpdate: () => {
          const index = Math.min(Math.floor(trip.at), route.length - 1);
          const from = index ? route[index - 1] : start;
          const to = route[index];
          const part = trip.at - index;
          spot.x = from.x + (to.x - from.x) * part;
          spot.y = from.y + (to.y - from.y) * part;
          draw(id);
          if (index === step) return;
          step = index;
          const front = from.x + from.y > to.x + to.y ? from : to;
          place(id, front.x, front.y);
        },
        onComplete: () => {
          place(id, end.x, end.y);
          wait(id);
        }
      }));
    };
    walkers.forEach(({ id }) => wait(id, Math.random() * rest));
    const current = walks.current;
    return () => {
      current.forEach((animation) => animation.kill());
      current.clear();
    };
  }, [crowd.town]);

  useLayoutEffect(() => {
    crowd.walkers.forEach(({ id }) => draw(id));
  });

  useEffect(() => {
    stopped.current = { held, asleep };
    walks.current.forEach((animation, id) => animation.paused(asleep || held === id));
  }, [held, asleep]);

  return { walkers: crowd.walkers, hold };
}