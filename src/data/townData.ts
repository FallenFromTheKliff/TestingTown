import { TbArticle, TbBook, TbChecklist, TbPuzzle, TbRobot, TbSchool, TbTable, TbTag } from "react-icons/tb";

import { TOWN_VERSION, type Asset, type Placement, type Theme, type Town } from "../engine/contract/bundle";
import type { Catalog } from "../engine/grid/catalog";
import { settleFences } from "../engine/grid/edits";
import { groundAt } from "../engine/grid/ground";
import { spawnVillagers } from "../engine/grid/walking";
import { tileSrc } from "../engine/renderer/groundArt";

import type { IconType } from "react-icons";
import type { User } from "../types/authTypes";

interface Building { name: string; picture: string; base?: number; icon: IconType; tag: string; does: string; heading: string; crumbs: string[]; visit?: boolean; x: number; y: number; flip?: boolean };
interface Villager { name: string; role: string; image: string; friends: string[] };

const MAP_SIZE = 37;

export const BUILDINGS: Record<string, Building> = {
  textbook: { name: "Textbook", picture: "red", base: 42, icon: TbBook, tag: "Additional print materials", does: "Browse the print materials that go with the textbooks: worksheets, handouts and teacher aids. The textbooks themselves are not included.", heading: "FIND IT BY", crumbs: ["School year", "Grade level", "Subject"], x: 5, y: 2 },
  sem: { name: "SEM", picture: "blue", base: 42, icon: TbArticle, tag: "Magazine archive", does: "Read back issues of the SEM magazine, organized by school year, grade level and subject.", heading: "FIND IT BY", crumbs: ["School year", "Grade level", "Subject"], x: 30, y: 5, flip: true },
  genyo: { name: "Genyo", picture: "purple", icon: TbRobot, tag: "E-learning platform", does: "Genyo is the first learning management system for Philippine Basic Education. It opens on its own website.", heading: "MADE FOR", crumbs: ["Teaching and learning", "Assessment"], visit: true, x: 2, y: 18, flip: true },
  checkbox: { name: "Checkbox", picture: "yellow", icon: TbChecklist, tag: "Online assessment portal", does: "Practice until you master the major subject areas. Checkbox opens on its own website.", heading: "SUBJECTS", crumbs: ["Science", "Math", "English", "Filipino", "Araling Panlipunan"], visit: true, x: 17, y: 5, flip: true },
  training: { name: "Training Arena", picture: "magenta", base: 45, icon: TbSchool, tag: "Past webinars", does: "Watch recordings of past Diwa webinars whenever you like.", heading: "FIND IT BY", crumbs: ["Webinar"], x: 18, y: 30 },
  mind: { name: "Diwa Mind Games", picture: "green", icon: TbPuzzle, tag: "Brain games", does: "Play brain teasers and logic games made for learners across grade levels.", heading: "WHAT IS INSIDE", crumbs: ["Brain teasers", "Logic games"], x: 31, y: 17 },
  sales: { name: "Sales Space", picture: "red", base: 42, icon: TbTag, tag: "Sales team only", does: "Presentations of the different Diwa products, for use by the sales team.", heading: "FIND IT BY", crumbs: ["Product"], x: 5, y: 14 },
  desk: { name: "Teacher's Desk", picture: "blue", base: 42, icon: TbTable, tag: "Files for teachers", does: "Open the folders and files shared with teachers.", heading: "FIND IT BY", crumbs: ["Type", "Folder"], x: 5, y: 30 }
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

const props: [string, string, number, number, number, number, number?][] = [
  ["tree", "Tree", 132, 2, 2, 6],
  ["pond", "Pond", 208, 4, 4, 64],
  ["fountain", "Fountain", 180, 3, 3, 34],
  ["bench", "Bench", 68, 1, 1, 20],
  ["fence", "Fence", 72, 1, 2, 22, -2],
  ["trash-bin", "Trash bin", 46, 1, 1, 8],
  ["cone-yellow", "Cone 1", 38, 1, 1, 9],
  ["cone-red", "Cone 2", 38, 1, 1, 9],
  ["cone-black", "Cone 3", 38, 1, 1, 9],
  ["cone-blue", "Cone 4", 38, 1, 1, 9],
  ["post-yellow", "Post 1", 56, 1, 1, 6],
  ["post-orange", "Post 2", 56, 1, 1, 6],
  ["lamp-round", "Lamp 1", 116, 1, 1, 5],
  ["lamp-flat", "Lamp 2", 116, 1, 1, 5],
  ["lamp-tapered", "Lamp 3", 116, 1, 1, 5]
];

const ground = (id: string, name: string, category: string, size = 64, file = `${id}-tile`): [string, Asset] => [id, { name, src: tileSrc(file), width: size, height: size, category, layer: 1 }];

const people = [
  ["boy-swept-hair", "Boy 1"],
  ["boy-center-part", "Boy 2"],
  ["boy-center-part-glasses", "Boy 3"],
  ["boy-short-hair", "Boy 4"],
  ["girl-long-hair", "Girl 1"],
  ["girl-pigtails", "Girl 2"],
  ["girl-pigtails-glasses", "Girl 3"]
];

const character = (name: string, src: string): Asset => ({ name, src, width: 84, height: 84, cols: 1, rows: 1, base: 10, category: "characters", layer: 2 });

const GROUND: Record<string, Asset> = Object.fromEntries([
  ground("grass", "Grass", "tiles"),
  ground("sidewalk", "Sidewalk", "tiles"),
  ground("walkway", "Walkway", "tiles"),
  ground("road", "Road", "roads"),
  ground("intersection", "Intersection", "roads", 128, "road-crosswalk-tile")
]);

const ASSETS: Record<string, Asset> = Object.fromEntries([
  ...Object.entries(BUILDINGS).map(([id, { name, picture, base = 48 }]) => [id, { name, src: `/assets/buildings/neobrutalist/${picture}.png`, width: 215, height: 215, cols: 3, rows: 3, base, category: "buildings", layer: 2 }]),
  ["flower-bed", { name: "Flower bed 1", src: "/assets/decoration/neobrutalist/flower-bed.svg", width: 48, height: 48, base: 10, category: "decoration", layer: 3 }],
  ["flower-bed-small", { name: "Flower bed 2", src: "/assets/decoration/neobrutalist/flower-bed.svg", width: 36, height: 36, base: 8, category: "decoration", layer: 3 }],
  ...props.map(([id, name, size, cols, rows, base, shift]) => [id, { name, src: `/assets/decoration/neobrutalist/${id}.png`, width: size, height: size, cols, rows, base, shift, category: "decoration", layer: 3, joins: id === "fence" }]),
  ...people.map(([id, name]) => [id, character(name, `/assets/characters/neobrutalist/${id}.png`)])
]);

const minimalist: [string, string, number, number][] = [
  ["textbook", "buildings/textbook", 215, 42],
  ["sem", "buildings/blue", 215, 44],
  ["genyo", "buildings/purple", 215, 48],
  ["checkbox", "buildings/yellow", 215, 48],
  ["training", "buildings/magenta", 215, 45],
  ["mind", "buildings/green", 215, 48],
  ["sales", "buildings/textbook", 215, 42],
  ["desk", "buildings/blue", 215, 44],
  ["tree", "decoration/tree", 134, 9],
  ["pond", "decoration/pond", 208, 60],
  ["fountain", "decoration/fountain", 180, 35],
  ["bench", "decoration/bench", 66, 15],
  ["fence", "decoration/fence", 72, 24],
  ["trash-bin", "decoration/trash-bin", 45, 8],
  ["cone-yellow", "decoration/cone-yellow", 38, 8],
  ["cone-red", "decoration/cone-red", 38, 8],
  ["cone-black", "decoration/cone-black", 38, 8],
  ["cone-blue", "decoration/cone-blue", 38, 8],
  ["post-yellow", "decoration/post-yellow", 50, 6],
  ["post-orange", "decoration/post-orange", 50, 6],
  ["lamp-round", "decoration/lamp-round", 116, 5],
  ["lamp-flat", "decoration/lamp-flat", 116, 5],
  ["lamp-tapered", "decoration/lamp-tapered", 116, 5],
  ["flower-bed", "decoration/flower-bed", 54, 3],
  ["flower-bed-small", "decoration/flower-bed", 40, 3],
  ["boy-short-hair", "characters/boy-center-part", 84, 8],
  ["boy-swept-hair", "characters/boy-swept-hair", 84, 8],
  ["boy-center-part", "characters/boy-center-part", 84, 8],
  ["boy-center-part-glasses", "characters/boy-center-part-glasses", 84, 8],
  ["girl-long-hair", "characters/girl-long-hair", 84, 8],
  ["girl-pigtails", "characters/girl-pigtails", 84, 8],
  ["girl-pigtails-glasses", "characters/girl-pigtails-glasses", 84, 8]
];

const redrawn: Record<string, Asset> = Object.fromEntries(minimalist.map(([id, picture, size, base]) => {
  const [kind, file] = picture.split("/");
  return [id, { ...ASSETS[id], src: `/assets/${kind}/minimalist/${file}.png`, width: size, height: size, base }];
}));

const named = (label: string, assets: Record<string, Asset>) => Object.fromEntries(Object.entries(assets).map(([id, asset]) => [id, { ...asset, name: `(${label}) ${asset.name}` }]));
const coded = (design: string, assets: Record<string, Asset>) => Object.fromEntries(Object.entries(assets).map(([id, asset]) => [`${design}-${id}`, asset]));

const neo = named("Neo", ASSETS);
const min = named("Min", redrawn);
const shared = { ...GROUND, ...coded("neo", neo), ...coded("min", min) };

export const catalog: Catalog = { assets: { ...shared, ...neo }, buildings: BUILDINGS, villagers: VILLAGERS };
const minimalistCatalog: Catalog = { ...catalog, assets: { ...shared, ...min } };

export const catalogOf = (theme: Theme) => theme === "minimalist" ? minimalistCatalog : catalog;
export const avatarOf = ({ id }: User, theme: Theme) => catalogOf(theme).assets[avatars[id % avatars.length]].src;
export const BUILDER_ASSETS = [...Object.keys(GROUND), ...Object.keys(ASSETS).flatMap((id) => [`neo-${id}`, `min-${id}`])].filter((id) => id !== "min-boy-short-hair");
export const plainName = (name: string) => name.replace(/^\((Neo|Min)\) /, "");
export const tilesText = ({ cols, rows }: { cols: number; rows: number }) => `${cols} × ${rows} ${cols * rows === 1 ? "tile" : "tiles"}`;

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
  return { ...paved, objects: [...paved.objects, ...spawnVillagers(paved, catalog)] };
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
    return town?.version === TOWN_VERSION ? settleFences(town, catalog) : createTown();
  } catch {
    return createTown();
  }
};

export const saveTown = (town: Town) => run("readwrite", (store) => store.put(town, "current")).then(
  () => localStorage.removeItem("detached-town"),
  () => localStorage.setItem("detached-town", JSON.stringify(town))
);