import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


/** Admit floor stances, including a seat bearing on the floor plane. */
export function requireFloorRiseEntry(
  context: IAutoMovieMotionHumanActionContext,
): IAutoMovieResult<IAutoMovieMotionHumanBase.Kind, IAutoMovieMotionError, null> {
  const kind: IAutoMovieMotionHumanBase.Kind = context.entry.base.kind;
  if (
    kind === "lying" || kind === "kneeling" || kind === "crouched" ||
    (kind === "seated" && context.entry.supports.some(({ part, kind, support }) =>
      part === "seat" && kind === "seat" && support.kind === "ground" &&
      (support.height ?? 0) === 0,
    ))
  )
    return { success: true, value: kind };
  return refuseHumanMotion({
    kind: "base",
    axis: "base",
    value: kind,
    feasible: {
      kind: "alternatives",
      values: ["lying", "kneeling", "crouched", "seated on the floor"],
    },
    reason: `getUp rises from the floor, and the body is ${kind} where it starts`,
    fix:
      kind === "seated"
        ? "rise from a seat with rise"
        : "lie down, kneel or crawl before it, or leave it out",
  }, context.offset, context.entry.posture.root);
}
