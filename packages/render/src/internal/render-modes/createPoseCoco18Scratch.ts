import type { IPoseCoco18Scratch } from "./IPoseCoco18Scratch";

/** Open an empty pose overlay scratch; GPU objects appear at the first draw. */
export function createPoseCoco18Scratch(): IPoseCoco18Scratch {
  return {
    geometry: undefined,
    xy: undefined,
    rgb: undefined,
    material: undefined,
    scene: undefined,
    camera: undefined,
    disposed: false,
  };
}
