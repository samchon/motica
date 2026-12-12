import type { IPoseCoco18Scratch } from "./IPoseCoco18Scratch";

/** Release every GPU resource a pose overlay scratch holds, once. */
export function disposePoseCoco18Scratch(scratch: IPoseCoco18Scratch): void {
  if (scratch.disposed) return;
  scratch.disposed = true;
  scratch.geometry?.dispose();
  scratch.geometry = undefined;
  scratch.xy = undefined;
  scratch.rgb = undefined;
  scratch.material?.dispose();
  scratch.material = undefined;
  scratch.scene = undefined;
  scratch.camera = undefined;
}
