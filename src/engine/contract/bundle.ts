/**
 * The shape of the town, shared by the mock data, the Laravel API and both editors.
 *
 * Laravel builds the same shape in app/Service/Town/TownService.php and the
 * resources in app/Http/Resources/Town/. A change here needs the same change there.
 */

/**
 * The format number of the bundle. Raise it only when the shape changes in a way
 * older code cannot read, never for an ordinary town edit. Raising it throws away
 * every copy kept in a browser, including edits saved with Edit Town and old backups.
 * Keep it equal to TownService::SCHEMA_VERSION in Laravel.
 */
export const SCHEMA_VERSION = 5;

/** Smallest and largest map, in tiles per side. Same limits as TownService. */
export const MIN_SIZE = 4;
export const MAX_SIZE = 64;

/** The furthest a thing can be nudged from its tile, in pixels, each way. */
export const MAX_NUDGE = 32;

/** The layers, front to back. Things stand on 2 or 3; layer 1 is always the ground. */
export const LAYERS = [{ level: 3, name: "Top" }, { level: 2, name: "Objects" }, { level: 1, name: "Ground" }];

/**
 * One thing on the map. "asset" is the code of a building, an NPC or a picture.
 * x and y are its back corner in tiles, dx and dy a small shift in pixels, and
 * flip mirrors it, which also swaps its columns and rows.
 */
export interface Placement { id: string; asset: string; x: number; y: number; layer: number; dx?: number; dy?: number; flip?: boolean }

/** The published map. "tiles" names the ground picture of painted tiles only, as "x,y". */
export interface Layout { cols: number; rows: number; tiles: Record<string, string>; objects: Placement[] }

/**
 * A picture as the drawing code uses it. base pushes it down so it stands on its
 * tiles. joins is for fences and walls, whose pieces join end to end in the
 * editors (grid/joining.ts); drawing the town does not need it.
 */
export interface Asset { name: string; src: string; width: number; height: number; category: string; layer: number; cols?: number; rows?: number; base?: number; scale?: number; joins?: boolean }

export interface AssetDef extends Asset { code: string; cols: number; rows: number; base: number }

/** A clickable building and its sign. The server sends only the ones the user may see. */
export interface BuildingDef {
  code: string;
  name: string;
  /** Code of the picture in the catalog's assets. */
  asset: string;
  /** Page to open. external_url wins when both are set; with neither, the sign says "coming soon". */
  route_path: string | null;
  external_url: string | null;
  tag: string | null;
  description: string | null;
  sign_heading: string | null;
  crumbs: string[];
}

export type InteractionType = "TALK" | "GUIDE" | "LINK" | "TOUR";
export type InteractionTrigger = "CLICK" | "NEAR" | "FIRST_VISIT";

/**
 * The details of an interaction. Which fields are used depends on the type:
 *   TALK   lines
 *   GUIDE  building (a building code), lines
 *   LINK   to (a page, "/textbook") or url (a website, "https://..."), label
 *   TOUR   steps, each with a building code and the text to show there
 */
export interface InteractionConfig { lines?: string[]; building?: string; to?: string; url?: string; label?: string; steps?: { building: string; text: string }[] }

export interface Interaction { id: number; type: InteractionType; trigger: InteractionTrigger; config: InteractionConfig }

/** A townsperson. walk_speed is seconds per tile, so a smaller number is faster. */
export interface NpcDef {
  code: string;
  name: string;
  role_label: string;
  asset: string;
  behavior: "WANDER" | "STATIONED";
  walk_speed: number;
  rest_seconds: number;
  friends: string[];
  interactions: Interaction[];
}

export interface TownBundle {
  schema_version: number;
  /** Changes whenever anything in the bundle changes. The API also sends it as the ETag. */
  version: string;
  town: Layout;
  catalog: { assets: AssetDef[]; buildings: BuildingDef[]; npcs: NpcDef[] };
}

export interface TownVersion { version: string; schema_version: number }

/**
 * The town being shown or edited: the published layout, plus what only the
 * browser editor adds. "custom" holds pictures and changes made in this browser.
 * "base" is the bundle version the edits were made on (see store/townStore.ts).
 */
export interface Town extends Layout { version: number; custom?: Record<string, Partial<Asset>>; base?: string }