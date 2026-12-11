import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import { preparedMotion } from "./preparedMotion";

/** Start at film second two with a lower frame delayed by a quarter second. */
export function delayedHumanInput(
  context: IAutoMovieMotionHumanActionContext,
  unavailable: number,
): IAutoMovieMotionHumanActionContext {
  type Site = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
  const prop: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "carrier", frame: ORIGIN, points: {} },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
    prepareSite: (): Site => (film: number): ReturnType<Site> => {
      if (film < unavailable) return { success: true, value: ORIGIN };
      const error: IAutoMovieMotionError = toHumanMotionError({
        kind: "reach",
        axis: "carrier.handle",
        value: film,
        reason: "the handle has left the rail",
        fix: "finish before the end of the rail",
      }, film);
      return {
        success: false,
        value: null,
        errors: [error],
        warnings: [{ ...error, axis: "rail.stop", severity: "warning" }],
      };
    },
  };
  return {
    ...context,
    offset: 2,
    prop: (): IAutoMovieMotionHumanPropReader => prop,
    beneath: [preparedMotion.part({
      inputs: [{
        name: "support",
        target: { type: "site", entity: "carrier", site: "handle" },
        delay: 0.25,
      }],
    })],
  };
}
