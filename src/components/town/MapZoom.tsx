import { TbFocusCentered, TbMinus, TbPlus } from "react-icons/tb";

import { homeView, zoomView, type Camera } from "../../engine/input/camera";
import { useZoom } from "../../engine/input/useCamera";

const button =
  "grid size-11.5 cursor-pointer place-items-center hover:bg-diwa-cyan/10 focus-visible:bg-diwa-gold focus-visible:outline-none minimal:focus-visible:bg-diwa-cyan/20";

interface MapZoomProps {
  camera: Camera;
  className?: string;
}

export default function MapZoom({ camera, className = "" }: MapZoomProps) {
  const zoom = useZoom(camera);

  return (
    <div
      role="group"
      aria-label="Map zoom"
      className={`brutal absolute flex items-center overflow-hidden rounded-full bg-white ${className}`}
    >
      <button type="button" onClick={() => camera.set((view) => zoomView(view, -0.1))} aria-label="Zoom out" className={button}>
        <TbMinus size={22} />
      </button>
      <output className="min-w-12.5 text-center font-helvetica text-sm font-bold max-md:hidden">{Math.round(zoom * 100)}%</output>
      <button type="button" onClick={() => camera.set((view) => zoomView(view, 0.1))} aria-label="Zoom in" className={button}>
        <TbPlus size={22} />
      </button>
      <button
        type="button"
        onClick={() => camera.set(homeView)}
        aria-label="Fit the town to the screen"
        className={`${button} md:border-l-2 md:border-diwa-dark-blue minimal:md:border-l minimal:md:border-diwa-dark-blue/15`}
      >
        <TbFocusCentered size={22} />
      </button>
    </div>
  )
}