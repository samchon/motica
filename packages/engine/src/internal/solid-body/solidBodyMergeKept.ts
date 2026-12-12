import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidBody,
} from "@automovie/interface";

import { solidCycleHeld } from "../solid-cycle/solidCycleHeld";

export function solidBodyMergeKept(
  face: IAutoMovieSolidBody.IFace,
  u: number,
  v: number,
): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
  if (face.sourceAtlas !== undefined) {
    const original = face.sourceAtlas.atlas.kept(face.sourceAtlas.face, u, v);
    if (!original.success || !original.value) return original;
  }
  for (const cycle of face.cycles) {
    const held = solidCycleHeld(cycle, u, v, face.surface.period);
    if (!held.success || !held.value) return held;
  }
  return { success: true, value: true };
}
