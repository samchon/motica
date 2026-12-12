import type {
  IAutoMovieSolidMesh,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { solidCycleReadPolyline } from "../solid-cycle/solidCycleReadPolyline";
import { solidMeshLoopMinimum } from "./solidMeshLoopMinimum";

export function solidMeshLoopKeeps(
  loop: IAutoMovieSolidMesh.ILoop,
  u: number,
  v: number,
  jet: IAutoMovieSolidSurface.IJet,
  margin: number,
  period: number | undefined,
): boolean {
  if (!solidCycleReadPolyline(loop, u, v, period)) return false;

  return solidMeshLoopMinimum(loop, u, v, jet, margin, period);
}
