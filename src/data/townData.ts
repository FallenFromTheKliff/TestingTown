import { TbArticle, TbBook, TbChecklist, TbPuzzle, TbRobot, TbSchool, TbTable, TbTag } from "react-icons/tb";

import { SCHEMA_VERSION, type Asset, type AssetDef, type BuildingDef, type NpcDef, type Placement, type Town } from "../engine/contract/bundle.ts";
import { assetOf, openCatalog, paletteOf } from "../engine/grid/catalog.ts";
import { crossingsOf, groundAt } from "../engine/grid/ground.ts";
import { validateTown } from "../engine/grid/validate.ts";
import { spawnWalkers, walkGrid } from "../engine/grid/walking.ts";
import { demoUser } from "./navInfo";

import type { IconType } from "react-icons";
import type { Role, User } from "../types/authTypes";

export type Theme = "neobrutalist" | "minimalist";
interface Building { name: string; color: string; icon: IconType; tag: string; does: string; heading: string; crumbs: string[]; visit?: boolean; roles?: Role[]; x: number; y: number; flip?: boolean };
interface Villager { name: string; role: string; image: string; friends: string[] };

const TOWN_VERSION = 6;
const MAP_SIZE = 37;

export const BUILDINGS: Record<string, Building> = {
  textbook: { name: "Textbook", color: "red", icon: TbBook, tag: "Additional print materials", does: "Browse the print materials that go with the textbooks: worksheets, handouts and teacher aids. The textbooks themselves are not included.", heading: "FIND IT BY", crumbs: ["School year", "Grade level", "Subject"], x: 5, y: 2 },
  sem: { name: "SEM", color: "blue", icon: TbArticle, tag: "Magazine archive", does: "Read back issues of the SEM magazine, organized by school year, grade level and subject.", heading: "FIND IT BY", crumbs: ["School year", "Grade level", "Subject"], x: 30, y: 5, flip: true },
  genyo: { name: "Genyo", color: "purple", icon: TbRobot, tag: "E-learning platform", does: "Genyo is the first learning management system for Philippine Basic Education. It opens on its own website.", heading: "MADE FOR", crumbs: ["Teaching and learning", "Assessment"], visit: true, x: 2, y: 18, flip: true },
  checkbox: { name: "Checkbox", color: "yellow", icon: TbChecklist, tag: "Online assessment portal", does: "Practice until you master the major subject areas. Checkbox opens on its own website.", heading: "SUBJECTS", crumbs: ["Science", "Math", "English", "Filipino", "Araling Panlipunan"], visit: true, x: 17, y: 5, flip: true },
  training: { name: "Training Arena", color: "magenta", icon: TbSchool, tag: "Past webinars", does: "Watch recordings of past Diwa webinars whenever you like.", heading: "FIND IT BY", crumbs: ["Webinar"], roles: ["TEACHER", "ADMIN"], x: 18, y: 30 },
  mind: { name: "Diwa Mind Games", color: "green", icon: TbPuzzle, tag: "Brain games", does: "Play brain teasers and logic games made for learners across grade levels.", heading: "WHAT IS INSIDE", crumbs: ["Brain teasers", "Logic games"], x: 31, y: 17 },
  sales: { name: "Sales Space", color: "red", icon: TbTag, tag: "Sales team only", does: "Presentations of the different Diwa products, for use by the sales team.", heading: "FIND IT BY", crumbs: ["Product"], roles: ["ADMIN"], x: 5, y: 14 },
  desk: { name: "Teacher's Desk", color: "blue", icon: TbTable, tag: "Files for teachers", does: "Open the folders and files shared with teachers.", heading: "FIND IT BY", crumbs: ["Type", "Folder"], roles: ["TEACHER", "ADMIN"], x: 5, y: 30 }
};

export const VILLAGERS: Record<string, Villager> = {
  mica: { name: "Mica Reyes", role: "Grade 5 student", image: "girl-pigtails", friends: ["tala", "dante"] },
  santos: { name: "Santos", role: "Grade 10 student", image: "boy-center-part-glasses", friends: ["mica", "ana"] },
  tala: { name: "Tala Cruz", role: "Grade 9 student", image: "girl-long-hair", friends: ["migs", "mica"] },
  migs: { name: "Migs Lim", role: "Grade 7 student", image: "boy-swept-hair", friends: ["tala", "bea"] },
  bea: { name: "Bea Tan", role: "Grade 8 student", image: "girl-pigtails-glasses", friends: ["migs", "joy"] },
  dante: { name: "Dante Ong", role: "Grade 6 student", image: "boy-short-hair", friends: ["santos", "mica"] },
  joy: { name: "Joy Villar", role: "Grade 4 student", image: "girl-pigtails", friends: ["bea", "santos"] },
  rey: { name: "Rey Cabral", role: "Grade 7 student", image: "boy-center-part", friends: ["paolo", "dante"] },
  paolo: { name: "Paolo Garcia", role: "Grade 9 student", image: "boy-swept-hair", friends: ["rey", "ana"] },
  ana: { name: "Ana Ramos", role: "Grade 6 student", image: "girl-long-hair", friends: ["santos", "paolo"] }
};

const avatars = ["boy-swept-hair", "boy-center-part", "boy-short-hair", "girl-pigtails", "boy-center-part-glasses", "girl-long-hair", "girl-pigtails-glasses"];
export const avatarOf = ({ id }: User) => `/assets/characters/${avatars[id % avatars.length]}.png`;

const props: [string, string, number, number, number, number][] = [
  ["tree", "Tree", 132, 2, 2, 6],
  ["pond", "Pond", 208, 4, 4, 64],
  ["fountain", "Fountain", 180, 3, 3, 34],
  ["bench", "Bench", 68, 1, 1, 20],
  ["fence", "Fence", 72, 1, 2, 21],
  ["trash-bin", "Trash bin", 46, 1, 1, 8],
  ["cone-yellow", "Yellow cone", 38, 1, 1, 9],
  ["cone-red", "Red cone", 38, 1, 1, 9],
  ["cone-black", "Black cone", 38, 1, 1, 9],
  ["cone-blue", "Blue cone", 38, 1, 1, 9],
  ["post-yellow", "Yellow post", 56, 1, 1, 6],
  ["post-orange", "Orange post", 56, 1, 1, 6],
  ["lamp-round", "Round lamp", 116, 1, 1, 5],
  ["lamp-flat", "Flat lamp", 116, 1, 1, 5],
  ["lamp-tapered", "Tapered lamp", 116, 1, 1, 5]
];

const tileSrc = (file: string, theme: Theme = "neobrutalist") => `/assets/baseplate/${theme}/${file}.svg`;
const plainTiles: Record<string, string> = { grass: "grass-tile", sidewalk: "sidewalk-tile", walkway: "sidewalk-tile", road: "road-tile", intersection: "intersection" };
const ground = (id: string, name: string, category: string, size = 64, file = `${id}-tile`): [string, Asset] => [id, { name, src: tileSrc(file), width: size, height: size, category, layer: 1 }];

const people = [
  ["boy-short-hair", "Boy with short hair"],
  ["boy-swept-hair", "Boy with swept hair"],
  ["boy-center-part", "Boy with center part"],
  ["boy-center-part-glasses", "Boy with glasses"],
  ["girl-long-hair", "Girl with long hair"],
  ["girl-pigtails", "Girl with pigtails"],
  ["girl-pigtails-glasses", "Girl with glasses"]
];

const character = (name: string, src: string): Asset => ({ name, src, width: 84, height: 84, cols: 1, rows: 1, base: 10, category: "characters", layer: 2 });

const ASSETS: Record<string, Asset> = Object.fromEntries([
  ground("grass", "Grass", "tiles"),
  ground("sidewalk", "Sidewalk", "tiles"),
  ground("walkway", "Walkway", "tiles"),
  ground("road", "Road", "roads"),
  ground("intersection", "Intersection", "roads", 128, "road-crosswalk-tile"),
  ...Object.entries(BUILDINGS).map(([id, { name, color }]) => [id, { name, src: `/assets/buildings/${color}.png`, width: 215, height: 215, cols: 3, rows: 3, base: 48, category: "buildings", layer: 2 }]),
  ["flower-bed", { name: "Flower bed", src: "/assets/decoration/flower-bed.svg", width: 48, height: 48, base: 10, category: "decoration", layer: 3 }],
  ["flower-bed-small", { name: "Small flower bed", src: "/assets/decoration/flower-bed.svg", width: 36, height: 36, base: 8, category: "decoration", layer: 3 }],
  ...props.map(([id, name, size, cols, rows, base]) => [id, { name, src: `/assets/decoration/${id}.png`, width: size, height: size, cols, rows, base, category: "decoration", layer: 3 }]),
  ...people.map(([id, name]) => [id, character(name, `/assets/characters/${id}.png`)])
]);

const defs = Object.entries(ASSETS).map(([code, asset]): AssetDef => ({ cols: asset.width / 64, rows: asset.height / 64, base: 0, ...asset, code }));
const buildings = Object.entries(BUILDINGS).filter(([, { roles }]) => !roles || roles.includes(demoUser.role)).map(([code, { name, tag, does, heading, crumbs }]): BuildingDef => ({ code, name, asset: code, route_path: null, external_url: null, tag, description: does, sign_heading: heading, crumbs }));
const npcs = Object.entries(VILLAGERS).map(([code, { name, role, image, friends }]): NpcDef => ({ code, name, role_label: role, asset: image, behavior: "WANDER", walk_speed: 2.5, rest_seconds: 3, friends, interactions: [] }));

export const catalog = openCatalog({ assets: defs, buildings, npcs });
export const BUILDER_ASSETS = [...paletteOf(catalog), ...people.map(([id]) => id)];

export const tileOf = (id: string, theme: Theme, custom?: Town["custom"]) => theme === "minimalist" && id in plainTiles ? tileSrc(plainTiles[id], theme) : assetOf(catalog, id, custom).src;

const corners = (x: number, y: number) => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
export const groundOf = (town: Town, theme: Theme) => {
  const { cols, rows, custom } = town;
  const plain = theme === "minimalist";
  const crossings = crossingsOf(town);
  const crossed = new Set(crossings.flatMap(([x, y]) => corners(x, y).map(String)));
  const surfaceAt = (x: number, y: number) => {
    const tile = groundAt(town, x, y);
    return tile === "walkway" ? "grass" : tile === "intersection" ? "road" : tile;
  };
  const roadArt = (x: number, y: number): [string, number] => {
    const sides = [[x, y + 1], [x - 1, y], [x, y - 1], [x + 1, y]];
    const crossing = sides.findIndex((side) => crossed.has(String(side)));
    if (crossed.has(`${x},${y}`)) return ["road-tile", 0];
    if (crossing >= 0) return ["road-crosswalk-tile", crossing % 2];
    const [south, west, north, east] = sides.map(([a, b]) => surfaceAt(a, b) === "road");
    const across = (west || east) && north !== south;
    const down = (north || south) && west !== east;
    if (across === down || (across ? x : y) % 2) return ["road-tile", 0];
    return ["road-lane-tile", across ? south ? 0 : 2 : west ? 1 : 3];
  };
  const artOf = (x: number, y: number): [string, number] => {
    const tile = groundAt(town, x, y);
    if (plain) {
      const [file, turns] = tile === "road" ? roadArt(x, y) : ["", 0];
      if (file === "road-crosswalk-tile") return [tileSrc(file, theme), turns];
      return [tile === "grass" ? tileSrc(["grass-tile", "grass-tile-variant-2", "grass-tile-variant-3"][(x * 7 + y * 13) % 3], theme) : tileOf(tile === "intersection" ? "road" : tile, theme, custom), 0];
    }
    if (tile === "grass") return [tileSrc((x + y) % 2 ? "grass-tile-variant-2" : x % 6 === 4 && y % 6 === 4 ? "grass-tile-variant-3" : "grass-tile"), 0];
    if (tile === "sidewalk" && (x + y * 2) % 7 === 0) return [tileSrc("sidewalk-tile-variant-2"), 0];
    if (surfaceAt(x, y) !== "road") return [assetOf(catalog, tile, custom).src, 0];
    const [file, turns] = roadArt(x, y);
    return [tileSrc(file), turns];
  };
  const tiles: Record<string, { src: string; turns: number; d: string }> = {};
  let edges = plain ? "" : `M0 0H${cols * 64}V${rows * 64}H0Z`;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const [src, turns] = artOf(x, y);
    const tile = tiles[`${src}${turns}`] ??= { src, turns, d: "" };
    tile.d += `M${x * 64 - 0.5} ${y * 64 - 0.5}h65v65h-65z`;
    if (x && surfaceAt(x, y) !== surfaceAt(x - 1, y)) edges += `M${x * 64} ${y * 64}v64`;
    if (y && surfaceAt(x, y) !== surfaceAt(x, y - 1)) edges += `M${x * 64} ${y * 64}h64`;
  }
  return { tiles: Object.values(tiles), edges, crossings: plain ? crossings : [] };
};

const wave = (n: number) => 36 + Math.sin(n * 1.9) * 9 + Math.sin(n * 4.7) * 6;
export const rimOf = (cols: number, rows: number, straight = false) => {
  const [w, h] = [cols * 64 + 36, rows * 64 + 36];
  const plan = straight ? [[[-36, -36], [w, -36]], [[w, -36], [w, h]], [[w, h], [-36, h]], [[-36, h], [-36, -36]]] : [
    Array.from({ length: cols + 1 }, (_, i) => [i * 64, -wave(i)]),
    Array.from({ length: rows + 1 }, (_, i) => [cols * 64 + wave(i + 9), i * 64]),
    Array.from({ length: cols + 1 }, (_, i) => [(cols - i) * 64, rows * 64 + wave(i + 5)]),
    Array.from({ length: rows + 1 }, (_, i) => [-wave(i + 3), (rows - i) * 64])
  ];
  const [back, right, front, left] = plan.map((edge) => edge.map(([x, y]) => [(x - y) / 2, (x + y) / 4]));
  const cut = [back.at(-1)!, ...right, ...front, left[0]];
  const side = (depth: number) => `M${[...cut, ...cut.toReversed().map(([x, y]) => [x, y + depth])].join("L")}Z`;
  return {
    top: `M${[...back, ...right, ...front, ...left].join("L")}Z`,
    grass: side(11),
    soil: side(32),
    stones: [right, front].flatMap((edge) => edge.filter((_, i) => i % 4 === 2)).map(([x, y]) => `M${x - 8} ${y + 22}l4-5h8l4 5-4 5h-8Z`).join("")
  };
};

const scenery: [string, number, number, boolean?][] = [
  ["fountain", 17, 17],
  ["tree", 14, 14], ["lamp-round", 17, 14], ["flower-bed", 16, 15], ["flower-bed-small", 14, 17], ["bench", 15, 17],
  ["tree", 21, 14], ["lamp-round", 22, 17], ["flower-bed", 19, 15], ["flower-bed-small", 19, 14], ["bench", 21, 17],
  ["tree", 14, 21], ["lamp-round", 14, 19], ["flower-bed", 16, 22], ["flower-bed-small", 15, 19], ["bench", 17, 21, true],
  ["lamp-round", 19, 22], ["flower-bed", 21, 21], ["flower-bed-small", 22, 19], ["flower-bed-small", 20, 22], ["bench", 21, 19], ["trash-bin", 22, 22],
  ["pond", 1, 5], ["tree", 1, 1], ["flower-bed", 4, 1], ["flower-bed-small", 8, 1], ["flower-bed-small", 6, 7], ["flower-bed-small", 9, 5], ["bench", 9, 6], ["trash-bin", 9, 7], ["lamp-flat", 9, 9],
  ["tree", 14, 1], ["tree", 21, 1], ["bench", 14, 5], ["flower-bed-small", 17, 9], ["flower-bed-small", 19, 9], ["trash-bin", 22, 8], ["lamp-flat", 14, 9],
  ["tree", 27, 1], ["tree", 34, 1], ["fence", 35, 5], ["fence", 35, 7], ["bench", 27, 5], ["flower-bed-small", 30, 9], ["flower-bed-small", 32, 9], ["lamp-tapered", 27, 9],
  ["tree", 1, 14], ["bench", 9, 19], ["trash-bin", 9, 20], ["flower-bed-small", 9, 16], ["flower-bed-small", 2, 22], ["flower-bed-small", 4, 22], ["lamp-flat", 9, 14],
  ["tree", 27, 14], ["tree", 34, 14], ["bench", 27, 19], ["trash-bin", 28, 19], ["flower-bed-small", 34, 17], ["flower-bed-small", 34, 19], ["lamp-tapered", 27, 22],
  ["tree", 1, 27], ["tree", 1, 33], ["fence", 1, 30], ["bench", 9, 28], ["flower-bed-small", 9, 30], ["flower-bed-small", 9, 32], ["lamp-flat", 9, 27],
  ["tree", 14, 27], ["tree", 14, 33], ["bench", 17, 35, true], ["trash-bin", 16, 35], ["flower-bed-small", 22, 30], ["flower-bed-small", 22, 32], ["lamp-tapered", 22, 27],
  ["pond", 29, 29], ["tree", 27, 27], ["tree", 34, 27], ["tree", 27, 34], ["fence", 28, 30], ["bench", 33, 30], ["bench", 30, 33, true], ["flower-bed", 35, 35], ["flower-bed-small", 34, 32], ["flower-bed-small", 32, 34],
  ["cone-yellow", 11, 5], ["cone-yellow", 12, 5], ["post-orange", 11, 6], ["post-orange", 12, 6],
  ["cone-red", 5, 24], ["cone-red", 5, 25], ["post-yellow", 6, 24], ["post-yellow", 6, 25],
  ["cone-blue", 30, 11], ["cone-black", 31, 11]
];

const plaza = Array.from({ length: 81 }, (_, index) => [14 + index % 9, 14 + Math.floor(index / 9)]).filter(([x, y]) => x === 18 || y === 18 || Math.max(Math.abs(x - 18), Math.abs(y - 18)) <= 2);

const doorway = (town: Town, { x, y, flip }: Placement) => {
  const cells = [];
  for (let step = 3; step < 9; step++) {
    const cell = flip ? [x + 1, y + step] : [x + step, y + 1];
    if (groundAt(town, cell[0], cell[1]) !== "grass") break;
    cells.push(cell);
  }
  return cells;
};

export const createTown = (): Town => {
  const buildings = Object.entries(BUILDINGS).map(([asset, { x, y, flip }]) => ({ id: asset, asset, x, y, layer: 2, flip }));
  const town: Town = { version: TOWN_VERSION, cols: MAP_SIZE, rows: MAP_SIZE, tiles: {}, objects: [...buildings, ...scenery.map(([asset, x, y, flip]) => ({ id: `${asset}-${x}-${y}`, asset, x, y, layer: 3, flip }))] };
  const paved = { ...town, tiles: Object.fromEntries([...plaza.map(([x, y]) => [`${x},${y}`, "sidewalk"]), ...buildings.flatMap((building) => doorway(town, building)).map(([x, y]) => [`${x},${y}`, "walkway"])]) };
  return { ...paved, objects: [...paved.objects, ...spawnWalkers(paved, catalog, walkGrid(paved, catalog))] };
};

export const readTown = (text: string): Town | null => {
  try {
    const town: Town = JSON.parse(text);
    const read = town.version === TOWN_VERSION ? validateTown(JSON.stringify({ ...town, version: SCHEMA_VERSION }), catalog) : null;
    return read && { ...read, version: TOWN_VERSION };
  } catch {
    return null;
  }
};

const run = <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  const open = indexedDB.open("detached-town", 1);
  open.onupgradeneeded = () => open.result.createObjectStore("town");
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const transaction = open.result.transaction("town", mode);
    const request = action(transaction.objectStore("town"));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  };
});

export const loadTown = async (): Promise<Town> => {
  try {
    const town: Town | undefined = JSON.parse(localStorage.getItem("detached-town") ?? "null") ?? await run<Town | undefined>("readonly", (store) => store.get("current"));
    return town?.version === TOWN_VERSION ? town : createTown();
  } catch {
    return createTown();
  }
};

export const saveTown = (town: Town) => run("readwrite", (store) => store.put(town, "current")).then(
  () => localStorage.removeItem("detached-town"),
  () => localStorage.setItem("detached-town", JSON.stringify(town))
);