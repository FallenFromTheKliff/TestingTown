import { useId } from "react";

import type { Theme, Town } from "../contract/bundle";
import type { Catalog } from "../grid/catalog";
import { groundOf, rimOf, tileOf } from "./groundArt";

interface TownGroundProps {
  tiles: Town["tiles"];
  cols: number;
  rows: number;
  custom?: Town["custom"];
  catalog: Catalog;
  theme: Theme;
}

export default function TownGround({ tiles, cols, rows, custom, catalog, theme }: TownGroundProps) {
  const groundId = useId();
  const flat = theme === "minimalist";
  const ground = groundOf({ tiles, cols, rows, custom }, catalog, theme);
  const rim = rimOf(cols, rows, flat);

  return (
    <>
      {flat ? (
        <>
          <path d={rim.soil} className="fill-flat-soil" />
          <path d={rim.grass} className="fill-flat-lawn-dark" />
          <path d={rim.top} className="fill-flat-lawn" />
        </>
      ) : (
        <>
          <path d={rim.top} strokeWidth="4" strokeLinejoin="round" className="fill-none stroke-town-ink" />
          <path d={rim.soil} strokeWidth="4" strokeLinejoin="round" paintOrder="stroke" className="fill-town-soil stroke-town-ink" />
          <path
            d={rim.grass}
            strokeWidth="4"
            strokeLinejoin="round"
            paintOrder="stroke"
            className="fill-town-lawn-dark stroke-town-ink"
          />
          <path d={rim.stones} strokeWidth="2" strokeLinejoin="round" className="fill-diwa-light-gray stroke-town-ink" />
          <path d={rim.top} className="fill-town-lawn" />
        </>
      )}
      <g transform="matrix(0.5 0.25 -0.5 0.25 0 0)">
        {ground.tiles.map(({ src, turns, d }, index) => (
          <g key={`${src}${turns}`}>
            <pattern
              id={`${groundId}${index}`}
              width="64"
              height="64"
              patternUnits="userSpaceOnUse"
              patternTransform={`rotate(${turns * 90} 32 32)`}
            >
              <image href={src} width="64" height="64" preserveAspectRatio="none" />
            </pattern>
            <path d={d} fill={`url(#${groundId}${index})`} />
          </g>
        ))}
        {flat ? (
          <path
            d={ground.edges}
            vectorEffect="non-scaling-stroke"
            strokeWidth="1.25"
            strokeLinecap="square"
            className="fill-none stroke-town-ink/35"
          />
        ) : (
          <path d={ground.edges} strokeWidth="5.5" strokeLinecap="square" className="fill-none stroke-town-ink" />
        )}
        {ground.crossings.map(([x, y]) => (
          <image key={`${x},${y}`} href={tileOf(catalog, "intersection", theme)} x={x * 64} y={y * 64} width="128" height="128" />
        ))}
      </g>
    </>
  )
}