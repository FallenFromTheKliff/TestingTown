import { useMemo, type ComponentProps, type ReactNode } from "react";
import { motion, type MotionProps } from "motion/react";

import { catalog, type Theme } from "../../data/townData";
import TownMap from "../../engine/renderer/TownMap.tsx";

import TownGround from "./TownGround";

const none: Record<number, boolean> = {};

interface ThemedMapProps extends Omit<ComponentProps<typeof TownMap>, "catalog" | "frameGround" | "frameObjects"> {
  theme: Theme;
  groundIn?: MotionProps;
  objectsIn?: MotionProps;
}

export default function ThemedMap({ theme, town, hidden = none, groundIn, objectsIn, className = "", ...map }: ThemedMapProps) {
  const { tiles, cols, rows, custom } = town;
  const layers = useMemo(() => ({ ...hidden, 1: true }), [hidden]);

  return (
    <TownMap
      {...map}
      town={town}
      catalog={catalog}
      hidden={layers}
      frameGround={(layer: ReactNode) => (
        <motion.div {...groundIn} className="absolute inset-0">
          {!hidden[1] && <TownGround tiles={tiles} cols={cols} rows={rows} custom={custom} theme={theme} />}
          {layer}
        </motion.div>
      )}
      frameObjects={(layer: ReactNode) => <motion.div {...objectsIn} className="absolute inset-0">{layer}</motion.div>}
      className={`${hidden[1] ? "" : "town-map--themed"} ${className}`}
    />
  )
}