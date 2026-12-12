import type { IAutoMovieMotionError, IAutoMovieMotionHumanSeated, IAutoMovieResult } from "@automovie/interface";

import { ratio as seatedRatio } from "../seated-2/ratio";
import type { IPopliteal as ISeatedPopliteal } from "./IPopliteal";
import { RATIO as SEATED_RATIO } from "./RATIO";
import { popliteal as seatedPopliteal } from "./popliteal";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a seat too low to sit on from standing, naming the least height. A
 * fixed working seat is judged by physical reach; its sitting surface must
 * stand above the feet's floor. An ordinary seat uses the height band.
 * Parameter body: The body.
 * Parameter seat: The seat.
 * Parameter under: The floor's height under the feet, world metres; the ground's
 * 0 when absent.
 * When the seat lies below its appropriate height
 * range.
 */
export function check(
  body: ISeatedPopliteal,
  seat: IAutoMovieMotionHumanSeated.ISeat,
  under: number = 0,
): IAutoMovieResult<IAutoMovieMotionHumanSeated.ISeat, IAutoMovieMotionError, null> {
  const working: boolean = seat.workingSeat === true;
  const least: number = working
    ? under
    : under + SEATED_RATIO[0] * seatedPopliteal(body);
  if (working ? seat.at.y <= least : seat.at.y < least) {
    const r: number = seatedRatio(body, seat, under);
    return refuseHumanMotion({
      kind: "reach",
      axis: "seat",
      value: seat.at.y,
      feasible: {
        kind: "range",
        minimum: least,
        maximum: null,
        unit: "m",
        ...(working ? { open: "minimum" } : {}),
      },
      reason: working
        ? "The working seat must be above the floor that supports the feet"
        : `A seat ${(seat.at.y - under).toFixed(3)} m high is ${r.toFixed(2)} of this body's popliteal height; seats from ${(least - under).toFixed(3)} m up suit it`,
      fix: working
        ? "put the working seat above its floor"
        : "use a seat whose height suits this body",
    }, undefined, seat.at);
  }
  return { success: true, value: seat };
}
