import { memo, useId } from "react";

import { groundOf, rimOf, tileOf, type Theme } from "../../data/townData";
import { mapBox } from "../../engine/renderer/projection.ts";

import type { Town } from "../../engine/contract/bundle.ts";

interface TownGroundProps {
  tiles: Town["tiles"];
  cols: number;
  rows: number;
  custom?: Town["custom"];
  theme: Theme;
}

export default memo(function TownGround({ tiles, cols, rows, custom, theme }: TownGroundProps) {
  const groundId = useId();
  const flat = theme === "minimalist";
  const box = mapBox({ cols, rows });
  const ground = groundOf({ version: 0, tiles, cols, rows, custom, objects: [] }, theme);
  const rim = rimOf(cols, rows, flat);

  return (
    <svg viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`} className="town-svg">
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
          <path d={rim.grass} strokeWidth="4" strokeLinejoin="round" paintOrder="stroke" className="fill-town-lawn-dark stroke-town-ink" />
          <path d={rim.stones} strokeWidth="2" strokeLinejoin="round" className="fill-diwa-light-gray stroke-town-ink" />
          <path d={rim.top} className="fill-town-lawn" />
        </>
      )}
      <g transform="matrix(0.5 0.25 -0.5 0.25 0 0)">
        {ground.tiles.map(({ src, turns, d }, index) => (
          <g key={`${src}${turns}`}>
            <pattern id={`${groundId}${index}`} width="64" height="64" patternUnits="userSpaceOnUse" patternTransform={`rotate(${turns * 90} 32 32)`}><image href={src} width="64" height="64" preserveAspectRatio="none" /></pattern>
            <path d={d} fill={`url(#${groundId}${index})`} />
          </g>
        ))}
        {flat ? <path d={ground.edges} vectorEffect="non-scaling-stroke" strokeWidth="1.25" strokeLinecap="square" className="fill-none stroke-town-ink/35" /> : <path d={ground.edges} strokeWidth="5.5" strokeLinecap="square" className="fill-none stroke-town-ink" />}
        {ground.crossings.map(([x, y]) => <image key={`${x},${y}`} href={tileOf("intersection", theme)} x={x * 64} y={y * 64} width="128" height="128" />)}
      </g>
    </svg>
  )
});