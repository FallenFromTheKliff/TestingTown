import type { Asset, Placement, Town } from "../contract/bundle";
import type { Catalog } from "../grid/catalog";
import {
  changeObject,
  deleteObject,
  deleteObjects,
  paintTile,
  placeObject,
  placeObjects,
  resizeTown,
  settleFences,
  tileProblem
} from "../grid/edits";

export type Command =
  | { type: "place"; object: Placement }
  | { type: "placeMany"; objects: Placement[] }
  | { type: "move"; id: string; to: Partial<Pick<Placement, "x" | "y" | "dx" | "dy" | "flip">> }
  | { type: "delete"; id: string }
  | { type: "deleteMany"; ids: string[] }
  | { type: "setLayer"; id: string; layer: number }
  | { type: "paintTile"; tile: string; x: number; y: number }
  | { type: "resize"; cols: number; rows: number }
  | { type: "setPicture"; code: string; patch: Partial<Asset> }
  | { type: "addPictures"; pictures: Record<string, Asset> }
  | { type: "deletePicture"; code: string }
  | { type: "replace"; town: Town };

export const applyCommand = (town: Town, catalog: Catalog, command: Command): Town | string => {
  switch (command.type) {
    case "place":
      return placeObject(town, catalog, command.object);
    case "placeMany":
      return placeObjects(town, catalog, command.objects);
    case "move":
      return changeObject(town, catalog, command.id, command.to);
    case "delete":
      return deleteObject(town, command.id);
    case "deleteMany":
      return deleteObjects(town, command.ids);
    case "setLayer":
      return changeObject(town, catalog, command.id, { layer: command.layer });
    case "paintTile":
      return paintTile(town, command.tile, command.x, command.y);
    case "resize":
      return resizeTown(town, catalog, command.cols, command.rows);
    case "setPicture": {
      const next = { ...town, custom: { ...town.custom, [command.code]: { ...town.custom?.[command.code], ...command.patch } } };
      const settled = settleFences(next, catalog);
      const fits = settled.objects.every((object) => object.asset !== command.code || !tileProblem(settled, catalog, object));
      return fits ? settled : "That size does not fit the placed copies";
    }
    case "addPictures":
      return { ...town, custom: { ...town.custom, ...command.pictures } };
    case "deletePicture": {
      const custom = { ...town.custom };
      delete custom[command.code];
      return {
        ...town,
        custom,
        objects: town.objects.filter(({ asset }) => asset !== command.code),
        tiles: Object.fromEntries(Object.entries(town.tiles).filter(([, tile]) => tile !== command.code))
      };
    }
    case "replace":
      return command.town;
  }
};