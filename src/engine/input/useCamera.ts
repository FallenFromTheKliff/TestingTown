import { useState, useSyncExternalStore } from "react";

import { createCamera, type Camera } from "./camera.ts";

/** One camera for as long as the page is open. */
export default function useCamera() {
  const [camera] = useState(createCamera);
  return camera;
}

/** The current zoom, for a zoom display. Redraws only when the zoom changes, not while panning. */
export const useZoom = (camera: Camera) => useSyncExternalStore(camera.subscribe, () => camera.get().zoom);