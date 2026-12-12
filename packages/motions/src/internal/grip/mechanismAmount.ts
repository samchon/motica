import type { IAutoMovieMotionError, IAutoMovieMotionHumanGrip, IAutoMovieResult } from "@automovie/interface";

import type { IDriven } from "./IDriven";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A mechanism's signed amount in its unit: a press's or a slide's metres, a
 * turn's or a swing's degrees; a press with no travel takes the articulation's
 * own.
 */
export function mechanismAmount(
  mechanism: IAutoMovieMotionHumanGrip.IMechanism,
  driven: IDriven | undefined,
  filmTime: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  switch (mechanism.type) {
    case "press": {
      const travel: number | undefined =
        mechanism.travel ?? driven?.declared?.travel;
      if (travel === undefined)
        return refuseHumanMotion({
          kind: "parameter",
          axis: "mechanism.travel",
          value: null,
          reason:
            "the press names no travel and its target's articulation states none",
          fix: "give the press's travel in metres",
        }, filmTime);
      return { success: true, value: travel };
    }
    case "slide":
      return { success: true, value: mechanism.travel };
    case "turn":
    case "swing":
      return { success: true, value: mechanism.angle };
  }
}
