import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { point as fieldPoint } from "../engineConicArcField/point";
import { NUMBER } from "../engineConicFieldJet/NUMBER";
import { inverse } from "./inverse";
import { outside } from "./outside";
import type { Inverse } from "./types/Inverse";

/** Read the radius at a phase by the same inverse as `locate`. */
export function value(
  a: number,
  b: number,
  r: number,
  phi: number,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  const selected: Inverse | null = inverse(a, b, r, phi);
  if (selected === null)
    return refuseGeometry("surface", outside(phi), { path: "$input.phi", value: phi });
  const value: number =
    selected.t === 0
      ? selected.first
      : Math.hypot(
          ...fieldPoint(
            NUMBER,
            selected.x,
            selected.y,
            selected.w,
            selected.t,
          ),
        ) * selected.scale;
  if (value <= 0)
    return refuseGeometry("surface", `Conic arc has no positive radius at phase ${phi}`, {
      path: "$input.phi",
      value: phi,
    });
  return { success: true, value };
}
