import type { NpcDef, Town } from "../contract/bundle.ts";
import { isPerson, type Catalog } from "../grid/catalog.ts";
import { derivedOf } from "../grid/derived.ts";
import { routeFrom, type Spot } from "../grid/walking.ts";

interface Person { npc: NpcDef; spot: Spot; from: Spot; route: Spot[]; time: number; rest: number; goal: string; front: number; still: boolean }

const stroller: NpcDef = { code: "", name: "", role_label: "", asset: "", behavior: "WANDER", walk_speed: 2.5, rest_seconds: 3, friends: [], interactions: [] };

/** How close, in tiles, someone must be to the visitor for a NEAR interaction. */
export const NEAR_DISTANCE = 3;

/** Show one person at a place. "front" is x + y of the nearer tile they touch, which decides what covers them. */
type Draw = (code: string, spot: Spot, front: number) => void;

interface CrowdOptions { town: Town; catalog: Catalog; draw: Draw; random?: () => number }

/**
 * Moves the townspeople. It knows nothing about the page: something else calls
 * tick() with the time that passed, and draw() puts each person on the screen.
 *
 * People who wander rest, pick a random walk, and rest again, using walk_speed
 * and rest_seconds from their own data. People who are not on a sidewalk stand still.
 */
export const createCrowd = ({ town, catalog, draw, random = Math.random }: CrowdOptions) => {
  const { grid, walkers } = derivedOf(town, catalog);
  const placed = town.objects.filter((object) => isPerson(catalog, object.asset) && !walkers.includes(object));
  const people = new Map<string, Person>([...walkers, ...placed].map(({ id, asset, x, y }, index) => {
    const npc = catalog.npcs[asset] ?? stroller;
    // The first rest is random, so they do not all set off together.
    return [id, { npc, spot: { x, y }, from: { x, y }, route: [], time: 0, rest: random() * npc.rest_seconds, goal: `${x},${y}`, front: x + y, still: index >= walkers.length }];
  }));
  let held: string | null = null;
  let watch: { at: Spot; met: Set<string>; onNear: (npc: NpcDef) => void } | null = null;

  const setOff = (person: Person) => {
    const goals = new Set([...people.values()].map(({ goal }) => goal));
    person.from = { ...person.spot };
    person.route = routeFrom(grid, `${person.spot.x},${person.spot.y}`, goals, random);
    person.time = 0;
    if (person.route.length) person.goal = `${person.route.at(-1)!.x},${person.route.at(-1)!.y}`;
    else person.rest = person.npc.rest_seconds;
  };

  const walk = (id: string, person: Person, seconds: number) => {
    const { route, npc } = person;
    person.time += seconds;
    const part = Math.min(1, person.time / (route.length * Math.max(npc.walk_speed, 0.05)));
    // Start and stop gently instead of at full speed.
    const at = (1 - Math.cos(Math.PI * part)) / 2 * route.length;
    const index = Math.min(Math.floor(at), route.length - 1);
    const from = index ? route[index - 1] : person.from;
    const to = route[index];
    person.spot = part === 1 ? { ...to } : { x: from.x + (to.x - from.x) * (at - index), y: from.y + (to.y - from.y) * (at - index) };
    person.front = part === 1 ? to.x + to.y : Math.max(from.x + from.y, to.x + to.y);
    if (part === 1) {
      person.route = [];
      person.rest = npc.rest_seconds;
    }
    draw(id, person.spot, person.front);
  };

  const greet = () => {
    if (!watch) return;
    for (const [id, { npc, spot }] of people) {
      if (watch.met.has(id) || Math.hypot(spot.x - watch.at.x, spot.y - watch.at.y) > NEAR_DISTANCE) continue;
      watch.met.add(id);
      watch.onNear(npc);
    }
  };

  return {
    /**
     * Move everyone by this many seconds. With walking off everyone waits where
     * they are and goes on from there later; they still notice the visitor.
     */
    tick: (seconds: number, walking = true) => {
      if (walking) for (const [id, person] of people) {
        if (person.still || id === held) continue;
        if (person.route.length) walk(id, person, seconds);
        else if ((person.rest -= seconds) <= 0) setOff(person);
      }
      greet();
    },
    /** Show everyone where they are now, for example after the map was drawn again. */
    drawAll: () => people.forEach(({ spot, front }, id) => draw(id, spot, front)),
    /** Stop one person, such as the one whose card is open. null lets them go on. */
    hold: (id: string | null) => { held = id; },
    spotOf: (id: string): Spot | undefined => people.get(id)?.spot,
    /** Report each person who comes near a place, once each. null stops watching. */
    watchNear: (at: Spot | null, onNear: (npc: NpcDef) => void) => { watch = at && { at, met: new Set(), onNear }; }
  };
};

export type Crowd = ReturnType<typeof createCrowd>;