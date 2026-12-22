import { memo, useId } from "react";

import type { Town } from "../contract/bundle.ts";
import { assetOf, type Catalog } from "../grid/catalog.ts";
import { crossingsOf } from "../grid/ground.ts";
import { groundPaths, rimPath } from "./groundPaths.ts";

interface GroundLayerProps { tiles: Town["tiles"]; cols: number; rows: number; custom?: Town["custom"]; catalog: Catalog }

/**
 * The ground of the map. It takes only what the ground depends on, so moving a
 * building, panning or choosing something never draws it again.
 */
export default memo(function GroundLayer({ tiles, cols, rows, custom, catalog }: GroundLayerProps) {
  const id = useId();
  const town: Town = { version: 0, tiles, cols, rows, custom, objects: [] };
  const { grass, paths } = groundPaths(town, catalog);
  const rim = rimPath(cols, rows);

  return (
    <>
      <path d={rim} transform="matrix(0.5 0.25 -0.5 0.25 0 14)" vectorEffect="non-scaling-stroke" strokeWidth="2" strokeLinejoin="round" className="town-rim" />
      <g transform="matrix(0.5 0.25 -0.5 0.25 0 0)">
        {paths.map(([src, d], index) => (
          <g key={src}>
            <pattern id={`${id}${index}`} width="64" height="64" patternUnits="userSpaceOnUse"><image href={src} width="64" height="64" preserveAspectRatio="none" /></pattern>
            {src === grass && <path d={rim} fill={`url(#${id}${index})`} />}
            <path d={d} fill={`url(#${id}${index})`} stroke={`url(#${id}${index})`} />
          </g>
        ))}
        {crossingsOf(town).map(([x, y]) => <image key={`${x},${y}`} href={assetOf(catalog, "intersection", custom).src} x={x * 64} y={y * 64} width="128" height="128" />)}
      </g>
    </>
  );
});