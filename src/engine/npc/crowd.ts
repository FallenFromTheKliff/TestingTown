import type { Placement, Town } from "../contract/bundle";
import type { Catalog } from "../grid/catalog";
import { isWalker, routeFrom, walkGrid, type Spot } from "../grid/walking";
import { toScreen } from "../renderer/projection";

const TILE_SECONDS = 2.5;
const REST_SECONDS = 3;

interface Walker {
  object: Placement;
  node: SVGGElement;
  from: Spot;
  spot: Spot;
  route: Spot[];
  time: number;
  rest: number;
}

const keyOf = ({ x, y }: Spot) => `${x},${y}`;
const depthOf = (node: Element) => Number(node.getAttribute("data-depth"));

export const createCrowd = (town: Town, catalog: Catalog, frame: HTMLElement) => {
  const walkable = walkGrid(town, catalog);
  const walkers = new Map<string, Walker>();
  let held: string | null = null;

  for (const object of town.objects) {
    const node = frame.querySelector<SVGGElement>(`[data-id="${CSS.escape(object.id)}"]`);
    if (!node || !isWalker(catalog, object, town.custom) || !walkable.has(keyOf(object))) continue;
    const spot = { x: object.x, y: object.y };
    walkers.set(object.id, { object, node, from: spot, spot, route: [], time: 0, rest: Math.random() * REST_SECONDS });
  }

  const draw = ({ object, node, spot }: Walker, front: number) => {
    const { x, y } = toScreen(spot.x - object.x, spot.y - object.y);
    node.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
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
    walker.rest = REST_SECONDS;
  };
  const slide = (walker: Walker, seconds: number) => {
    const { route } = walker;
    walker.time += seconds;
    const part = Math.min(1, walker.time / (route.length * TILE_SECONDS));
    const at = ((1 - Math.cos(Math.PI * part)) / 2) * route.length;
    const index = Math.min(Math.floor(at), route.length - 1);
    const from = index ? route[index - 1] : walker.from;
    const to = route[index];
    walker.spot = part === 1 ? to : { x: from.x + (to.x - from.x) * (at - index), y: from.y + (to.y - from.y) * (at - index) };
    if (part === 1) walker.route = [];
    draw(walker, part === 1 ? to.x + to.y : Math.max(from.x + from.y, to.x + to.y));
  };

  walkers.forEach((walker) => draw(walker, walker.spot.x + walker.spot.y));

  return {
    tick: (seconds: number) =>
      walkers.forEach((walker, id) => {
        if (id === held) return;
        if (walker.route.length) slide(walker, seconds);
        else if ((walker.rest -= seconds) <= 0) setOff(walker);
      }),
    hold: (id: string | null) => {
      held = id;
    },
    spotOf: (id: string) => walkers.get(id)?.spot
  };
};

export type Crowd = ReturnType<typeof createCrowd>;