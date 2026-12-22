import { TbArticle, TbBook, TbChecklist, TbPuzzle, TbRobot, TbSchool, TbTable, TbTag } from "react-icons/tb";

import { TOWN_VERSION, type Asset, type Placement, type Town } from "../engine/contract/bundle";
import type { Catalog } from "../engine/grid/catalog";
import { groundAt } from "../engine/grid/ground";
import { spawnVillagers } from "../engine/grid/walking";
import { tileSrc } from "../engine/renderer/groundArt";

import type { IconType } from "react-icons";
import type { User } from "../types/authTypes";

interface Building { name: string; color: string; icon: IconType; tag: string; does: string; heading: string; crumbs: string[]; visit?: boolean; x: number; y: number; flip?: boolean };
interface Villager { name: string; role: string; image: string; friends: string[] };

const MAP_SIZE = 37;

export const BUILDINGS: Record<string, Building> = {
  textbook: { name: "Textbook", color: "red", icon: TbBook, tag: "Additional print materials", does: "Browse the print materials that go with the textbooks: worksheets, handouts and teacher aids. The textbooks themselves are not included.", heading: "FIND IT BY", crumbs: ["School year", "Grade level", "Subject"], x: 5, y: 2 },
  sem: { name: "SEM", color: "blue", icon: TbArticle, tag: "Magazine archive", does: "Read back issues of the SEM magazine, organized by school year, grade level and subject.", heading: "FIND IT BY", crumbs: ["School year", "Grade level", "Subject"], x: 30, y: 5, flip: true },
  genyo: { name: "Genyo", color: "purple", icon: TbRobot, tag: "E-learning platform", does: "Genyo is the first learning management system for Philippine Basic Education. It opens on its own website.", heading: "MADE FOR", crumbs: ["Teaching and learning", "Assessment"], visit: true, x: 2, y: 18, flip: true },
  checkbox: { name: "Checkbox", color: "yellow", icon: TbChecklist, tag: "Online assessment portal", does: "Practice until you master the major subject areas. Checkbox opens on its own website.", heading: "SUBJECTS", crumbs: ["Science", "Math", "English", "Filipino", "Araling Panlipunan"], visit: true, x: 17, y: 5, flip: true },
  training: { name: "Training Arena", color: "magenta", icon: TbSchool, tag: "Past webinars", does: "Watch recordings of past Diwa webinars whenever you like.", heading: "FIND IT BY", crumbs: ["Webinar"], x: 18, y: 30 },
  mind: { name: "Diwa Mind Games", color: "green", icon: TbPuzzle, tag: "Brain games", does: "Play brain teasers and logic games made for learners across grade levels.", heading: "WHAT IS INSIDE", crumbs: ["Brain teasers", "Logic games"], x: 31, y: 17 },
  sales: { name: "Sales Space", color: "red", icon: TbTag, tag: "Sales team only", does: "Presentations of the different Diwa products, for use by the sales team.", heading: "FIND IT BY", crumbs: ["Product"], x: 5, y: 14 },
  desk: { name: "Teacher's Desk", color: "blue", icon: TbTable, tag: "Files for teachers", does: "Open the folders and files shared with teachers.", heading: "FIND IT BY", crumbs: ["Type", "Folder"], x: 5, y: 30 }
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
  ...props.map(([id, name, size, cols, rows, base]) => [id, { name, src: `/assets/decoration/${id}.png`, width: size, height: size, cols, rows, base, category: "decoration", layer: 3, joins: id === "fence" }]),
  ...people.map(([id, name]) => [id, character(name, `/assets/characters/${id}.png`)])
]);

export const catalog: Catalog = { assets: ASSETS, buildings: BUILDINGS, villagers: VILLAGERS };
export const BUILDER_ASSETS = Object.keys(ASSETS);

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
    return town?.version === TOWN_VERSION ? town : createTown();
  } catch {
    return createTown();
  }
};

export const saveTown = (town: Town) => run("readwrite", (store) => store.put(town, "current")).then(
  () => localStorage.removeItem("detached-town"),
  () => localStorage.setItem("detached-town", JSON.stringify(town))
);