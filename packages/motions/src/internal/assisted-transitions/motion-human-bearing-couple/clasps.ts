import type {
  AutoMovieHumanoidRegion,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBearing,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


/**
 * Refuse a hand clasped on its own bearer, or on another bearer when there is
 * none, and a hand gripping its own wrist.
 */
export function clasps(
  key: IAutoMovieMotionHumanBearing.ICoupleKey,
  own: "bearer" | "second",
  paired: boolean,
  axis: string,
  filmTime?: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  for (const [i, hold] of key.holds.entries()) {
    if (hold === null) continue;
    if (hold.grips.type === "own") {
      const wrist: AutoMovieHumanoidRegion =
        i === 0 ? "wristLeft" : "wristRight";
      if (hold.grips.region === wrist)
        return refuseHumanMotion({
          kind: "parameter",
          axis: `${axis}.holds[${i}].grips.region`,
          value: hold.grips.region,
          feasible: {
            kind: "alternatives",
            values: [i === 0 ? "wristRight" : "wristLeft"],
          },
          reason: `the ${i === 0 ? "left" : "right"} hand would grip its own wrist`,
          fix: "grip the other arm's wrist or forearm",
        }, filmTime);
      continue;
    }
    if (hold.grips.type !== "bearer" || (paired && hold.grips.role !== own)) continue;
    return refuseHumanMotion({
        kind: "parameter",
        axis: `${axis}.holds[${i}].grips`,
        value: hold.grips,
        feasible: paired
          ? {
              kind: "alternatives",
              values: [own === "bearer" ? "second" : "bearer"],
            }
          : null,
        reason: paired
          ? `the ${own}'s hand would clasp the ${own}'s own ${hold.grips.region}`
          : `a hand clasps another bearer's ${hold.grips.region}, but no second bearer is named`,
        fix: paired
          ? "clasp a region of the other bearer"
          : "name a second helper, or hold a region of the borne body",
    }, filmTime);
  }
  return { success: true, value: undefined };
}
