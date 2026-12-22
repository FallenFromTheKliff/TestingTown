import type { Asset, Placement, Town } from "../contract/bundle.ts";
import type { Catalog } from "../grid/catalog.ts";
import { blockedBy, changeObject, deleteObject, paintTile, paintTiles, placeObject, placeObjects, resizeTown } from "../grid/edits.ts";

/**
 * Every edit an editor can make, written as plain data. Both editors send these
 * to the same function, so an edit follows the same rules wherever it is made.
 *
 * The browser editor (5173) uses all but rename and swapAsset. The super-admin
 * editor (8000) uses those two as well, but not the picture commands, because
 * its pictures live in the database.
 *
 * To add an edit: add its shape here and its case in applyCommand.
 */
export type Command =
  | { type: "place"; object: Placement }
  | { type: "placeMany"; objects: Placement[] }
  | { type: "move"; id: string; to: Partial<Pick<Placement, "x" | "y" | "dx" | "dy" | "flip">> }
  | { type: "delete"; id: string }
  | { type: "setLayer"; id: string; layer: number }
  | { type: "rename"; id: string; name: string }
  | { type: "swapAsset"; id: string; asset: string }
  | { type: "paintTile"; tile: string; x: number; y: number }
  | { type: "paint"; tile: string; cells: [number, number][] }
  | { type: "resize"; cols: number; rows: number }
  | { type: "setPicture"; code: string; patch: Partial<Asset> }
  | { type: "deletePicture"; code: string }
  | { type: "replace"; town: Town };

/** The town after one edit, or a sentence saying why the edit is not allowed. */
export const applyCommand = (town: Town, catalog: Catalog, command: Command): Town | string => {
  switch (command.type) {
    case "place": return placeObject(town, catalog, command.object);
    case "placeMany": return placeObjects(town, catalog, command.objects);
    case "move": return changeObject(town, catalog, command.id, command.to);
    case "delete": return deleteObject(town, command.id);
    case "setLayer": return changeObject(town, catalog, command.id, { layer: command.layer });
    case "rename": return command.name.trim() ? changeObject(town, catalog, command.id, { id: command.name.trim() }) : "An item needs an id";
    case "swapAsset": return changeObject(town, catalog, command.id, { asset: command.asset });
    case "paintTile": return paintTile(town, command.tile, command.x, command.y);
    case "paint": return paintTiles(town, command.tile, command.cells);
    case "resize": return resizeTown(town, catalog, command.cols, command.rows);
    case "setPicture": {
      const next = { ...town, custom: { ...town.custom, [command.code]: { ...town.custom?.[command.code], ...command.patch } } };
      const fits = next.objects.every((object) => object.asset !== command.code || !blockedBy(next, catalog, object));
      return fits ? next : "That size does not fit the placed copies";
    }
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
    case "replace": return command.town;
  }
};