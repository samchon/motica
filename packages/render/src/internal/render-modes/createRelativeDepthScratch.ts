import type { IRelativeDepthScratch } from "./IRelativeDepthScratch";

/** Open an empty relative depth scratch; targets appear at the first draw. */
export function createRelativeDepthScratch(): IRelativeDepthScratch {
  return {
    inverse: undefined,
    inverseWidth: 0,
    inverseHeight: 0,
    mips: [],
    geometry: undefined,
    reduceMaterial: undefined,
    normalizeMaterial: undefined,
    scene: undefined,
    camera: undefined,
    disposed: false,
  };
}
