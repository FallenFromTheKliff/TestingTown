import { useState, useSyncExternalStore } from "react";

import { createCamera, type Camera } from "./camera";

export default function useCamera() {
  const [camera] = useState(createCamera);
  return camera;
}

export const useZoom = (camera: Camera) => useSyncExternalStore(camera.subscribe, () => camera.get().zoom);