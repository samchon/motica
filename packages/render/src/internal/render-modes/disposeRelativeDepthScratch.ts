import type { IRelativeDepthScratch } from "./IRelativeDepthScratch";

/** Release every GPU resource a relative depth scratch holds, once. */
export function disposeRelativeDepthScratch(
  scratch: IRelativeDepthScratch,
): void {
  if (scratch.disposed) return;
  scratch.disposed = true;
  scratch.inverse?.dispose();
  scratch.inverse = undefined;
  for (const mip of scratch.mips) mip.dispose();
  scratch.mips = [];
  scratch.geometry?.dispose();
  scratch.geometry = undefined;
  scratch.reduceMaterial?.dispose();
  scratch.reduceMaterial = undefined;
  scratch.normalizeMaterial?.dispose();
  scratch.normalizeMaterial = undefined;
  scratch.scene = undefined;
  scratch.camera = undefined;
}
