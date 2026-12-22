import type { Placement, Town } from "../contract/bundle";
import type { Catalog } from "../grid/catalog";
import { isWalker, routeFrom, walkGrid, type Spot } from "../grid/walking";
import { HALF_HEIGHT, HALF_WIDTH, spriteBox } from "../renderer/projection";

const TILE_SECONDS = 1.8;
const REST_SECONDS = 3;
const BOB = 2;
const SWAY = 2;

interface Walker { object: Placement; node: SVGGElement; pivot: string; from: Spot; spot: Spot; route: Spot[]; time: number; rest: number; pace: number };

const keyOf = ({ x, y }: Spot) => `${x},${y}`;
const restFor = () => REST_SECONDS * (0.5 + Math.random());
const depthOf = (node: Element) => Number(node.getAttribute("data-depth"));

export const createCrowd = (town: Town, catalog: Catalog, frame: HTMLElement) => {
  const walkable = walkGrid(town, catalog);
  const walkers = new Map<string, Walker>();
  let held: string | null = null;

  for (const object of town.objects) {
    const node = frame.querySelector<SVGGElement>(`[data-id="${CSS.escape(object.id)}"]`);
    if (!node || !isWalker(catalog, object, town.custom) || !walkable.has(keyOf(object))) continue;
    const { left, bottom } = spriteBox(catalog, object, town.custom);
    const spot = { x: object.x, y: object.y };
    walkers.set(object.id, { object, node, pivot: `${left} ${bottom}`, from: spot, spot, route: [], time: 0, rest: restFor() * Math.random(), pace: TILE_SECONDS * (0.9 + Math.random() * 0.2) });
  }

  const draw = ({ object, node, pivot, spot }: Walker, step = 0) => {
    const x = (spot.x - spot.y - object.x + object.y) * HALF_WIDTH;
    const y = (spot.x + spot.y - object.x - object.y) * HALF_HEIGHT;
    const swing = Math.sin(step * Math.PI * 2);
    node.setAttribute("transform", `translate(${x.toFixed(2)} ${(y - Math.abs(swing) * BOB).toFixed(2)}) rotate(${(swing * SWAY).toFixed(2)} ${pivot})`);
  };
  const layer = ({ object, node }: Walker, front: number) => {
    const depth = front + 1 + object.layer / 10;
    if (depthOf(node) === depth) return;
    node.setAttribute("data-depth", String(depth));
    const next = [...node.parentElement!.children].find((other) => other !== node && depthOf(other) > depth) ?? null;
    if (node.nextElementSibling !== next) node.parentElement!.insertBefore(node, next);
  };
  const setOff = (walker: Walker) => {
    const goals = new Set([...walkers.values()].map(({ spot, route }) => keyOf(route.at(-1) ?? spot)));
    walker.from = walker.spot;
    walker.route = routeFrom(walkable, keyOf(walker.spot), goals);
    walker.time = 0;
    walker.rest = restFor();
  };
  const walk = (walker: Walker, seconds: number) => {
    walker.time += seconds / walker.pace;
    if (walker.time >= 1) {
      walker.time -= 1;
      walker.from = walker.route.shift()!;
    }
    const { from, route, time } = walker;
    const to = route[0] ?? from;
    walker.spot = route.length ? { x: from.x + (to.x - from.x) * time, y: from.y + (to.y - from.y) * time } : from;
    layer(walker, Math.max(from.x + from.y, to.x + to.y));
    draw(walker, route.length ? time : 0);
  };

  const group = walkers.values().next().value?.node.parentElement;
  walkers.forEach(({ object, node }) => node.setAttribute("data-depth", String(object.x + object.y + 1 + object.layer / 10)));
  group?.append(...[...group.children].sort((a, b) => depthOf(a) - depthOf(b)));

  return {
    tick: (seconds: number) => walkers.forEach((walker, id) => {
      if (id === held) return;
      if (walker.route.length) walk(walker, seconds);
      else if ((walker.rest -= seconds) <= 0) setOff(walker);
    }),
    hold: (id: string | null) => {
      held = id;
      const walker = id && walkers.get(id);
      if (walker) draw(walker);
    },
    spotOf: (id: string) => walkers.get(id)?.spot
  };
};

export type Crowd = ReturnType<typeof createCrowd>;