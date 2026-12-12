import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieViewConic } from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { value as arcValue } from "../engineConicArc/value";
import { value as hermiteValue } from "../engineConicHermite/value";
import type { Selection } from "./Selection";
import { selectPiece } from "./selectPiece";
import { unread } from "./unread";

/** Read the radial value without phase derivatives. */
export function value(
  curve: IAutoMovieViewConic.ICurve,
  phi: number,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  const selected: Selection | null = selectPiece(curve, phi);
  if (selected === null)
    return refuseGeometry("surface", unread(curve, phi), { path: "$input.phi", value: phi });
  const { local, toEnd, arc, kind }: Selection = selected;
  if (local === 0) {
    if (arc.extents[0] <= 0)
      return refuseGeometry("surface", `View conic has no positive radius at phase ${phi}`, {
        path: "$input.phi",
        value: phi,
      });
    return { success: true, value: arc.extents[0] };
  }
  return kind === "conic"
    ? arcValue(arc.extents[0], arc.extents[1], arc.shoulder, local)
    : hermiteValue(
        kind === "start" ? arc.start! : arc.end!,
        kind === "start" ? local : toEnd,
      );
}
