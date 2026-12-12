import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieResult,
} from "@automovie/interface";

import { readLyingOrientation } from "./readLyingOrientation";
import { requireFloorRiseEntry } from "./requireFloorRiseEntry";

/** Distinguish sitting on the floor and the front and back lying routes. */
export function readFloorRiseEntry(
  context: IAutoMovieMotionHumanActionContext,
): IAutoMovieResult<IAutoMovieMotionHumanBase.RiseEntry, IAutoMovieMotionError, null> {
  const entry = requireFloorRiseEntry(context);
  if (!entry.success) return entry;
  if (entry.value === "seated") return { success: true, value: "seated" };
  if (entry.value !== "lying") return { success: true, value: "low" };
  const { turn } = readLyingOrientation(context.entry.posture);
  return { success: true, value: Math.abs(turn) < 90 ? "supine" : "prone" };
}
