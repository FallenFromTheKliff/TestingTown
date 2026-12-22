import type { Interaction, InteractionConfig, InteractionTrigger, InteractionType, NpcDef } from "../contract/bundle.ts";
import type { Catalog } from "../grid/catalog.ts";

/** What the page can do for an interaction. The page decides how each one looks. */
export interface InteractionActions {
  say: (npc: NpcDef, lines: string[]) => void;
  /** Move to a building and open its sign. */
  guide: (npc: NpcDef, building: string, lines: string[]) => void;
  open: (link: { to: string } | { url: string }) => void;
  tour: (npc: NpcDef, steps: { building: string; text: string }[]) => void;
}

/** A page of this site, or an https website. Anything else is refused, so data can never run code. */
export const safeLink = ({ to, url }: InteractionConfig) => {
  if (to && /^\/(?![/\\])/.test(to)) return { to };
  if (url && /^https:\/\//i.test(url)) return { url };
  return null;
};

/**
 * One handler per type. Adding or changing an NPC needs only data; a new entry
 * here is needed only for a new kind of behavior, together with its case in
 * Laravel's app/Enums/Town/InteractionType.php.
 */
const handlers: Record<InteractionType, (npc: NpcDef, config: InteractionConfig, actions: InteractionActions) => void> = {
  TALK: (npc, { lines = [] }, { say }) => { if (lines.length) say(npc, lines); },
  GUIDE: (npc, { building, lines = [] }, { guide }) => { if (building) guide(npc, building, lines); },
  LINK: (_npc, config, { open }) => {
    const link = safeLink(config);
    if (link) open(link);
  },
  TOUR: (npc, { steps = [] }, { tour }) => { if (steps.length) tour(npc, steps); }
};

export const runInteraction = (npc: NpcDef, { type, config }: Interaction, actions: InteractionActions) => handlers[type]?.(npc, config, actions);

export const interactionsOn = (npc: NpcDef, trigger: InteractionTrigger) => npc.interactions.filter((interaction) => interaction.trigger === trigger);

/** What an NPC says on their card when clicked. */
export const linesOnClick = (npc: NpcDef) => interactionsOn(npc, "CLICK").filter(({ type }) => type === "TALK").flatMap(({ config }) => config.lines ?? []);

/** The other click interactions, each shown as a button so nobody is moved or sent away without choosing it. */
export const choicesOnClick = (npc: NpcDef, catalog: Catalog) => interactionsOn(npc, "CLICK").filter(({ type }) => type !== "TALK").map((interaction) => {
  const { type, config } = interaction;
  const label = config.label || (type === "GUIDE" ? `Show me ${catalog.buildings[config.building ?? ""]?.name ?? "the way"}` : type === "TOUR" ? "Show me around" : "Open link");
  return { interaction, label };
});

const metKey = (visitor: number) => `dlt-met-${visitor}`;

/**
 * FIRST_VISIT interactions this visitor has not had yet in this browser. Reading
 * them does not mark them; call markMet once they are shown.
 */
export const firstVisits = (catalog: Catalog, visitor: number) => {
  let met: number[] = [];
  try { met = JSON.parse(localStorage.getItem(metKey(visitor)) ?? "[]"); } catch { /* Storage is blocked: greet again. */ }
  return Object.values(catalog.npcs).flatMap((npc) => interactionsOn(npc, "FIRST_VISIT").filter(({ id }) => !met.includes(id)).map((interaction) => ({ npc, interaction })));
};

export const markMet = (visitor: number, ids: number[]) => {
  try {
    const met: number[] = JSON.parse(localStorage.getItem(metKey(visitor)) ?? "[]");
    localStorage.setItem(metKey(visitor), JSON.stringify([...new Set([...met, ...ids])]));
  } catch { /* Storage is blocked: nothing to remember. */ }
};