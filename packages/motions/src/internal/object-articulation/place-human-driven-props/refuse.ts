import type { IAutoMovieMotionHumanPreparedProp } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Refuse a prepared prop track the drive cannot place. */
export function refuse(
  track: IAutoMovieMotionHumanPreparedProp,
  filmTime: number,
  reason: string,
  fix: string,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "parameter",
    axis: `props.${track.prop}.track`,
    value: track.prop,
    reason,
    fix,
  }, filmTime);
}
