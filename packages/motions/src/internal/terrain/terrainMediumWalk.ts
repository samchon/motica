import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import type { AutoMovieMotionHumanTerrain } from "../../terrain/AutoMovieMotionHumanTerrain";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { MEDIUM_WALK_CUTS } from "./MEDIUM_WALK_CUTS";

/**
 * Walk on a level route with the pace and posture adapted to its media.
 */
export function terrainMediumWalk(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTerrain.IMediumWalk>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { to, via, medium }: AutoMovieMotionHumanTerrain.IMediumWalk = context.params;
  const walk: ReturnType<typeof AutoMovieMotionHumanStep.prepareLocomote> = AutoMovieMotionHumanStep.prepareLocomote(context, {
    mode: "walk",
    path: [...(via ?? []), to],
    turn: "step",
    ...(medium === undefined ? {} : { medium }),
  });
  if (walk.value === null) return noHumanMotionValue(walk);
  const travel: typeof walk.value = walk.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"travel", "arrived">> =
    AutoMovieMotionHumanPhases.sequenceResult<"travel", "arrived">(context, {
      phases: [{ name: "travel", length: travel.end, fixed: true, event: false }],
      names: walk.success ? { end: "arrived" } : {},
    });
  if (!clock.success) return withContactWarnings({
    ...clock,
    errors: walk.success ? clock.errors : [...walk.errors, ...clock.errors],
  }, walk);
  const phases: IAutoMovieMotionHumanPhases<"start" | "travel" | "arrived" | "end"> = clock.value;
  const base: ReturnType<typeof travel.place> = travel.place({ phases, start: "travel", end: "end" });
  const placed: typeof base = walk.success ? base : {
    ...base,
    success: false,
    errors: base.success ? walk.errors : [...walk.errors, ...base.errors],
  };
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: placed,
    parts: [],
    family: "mediumWalk",
    ...(walk.success ? { decisive: "arrived" } : {}),
    interrupts: MEDIUM_WALK_CUTS,
    yields: ["head", "leftArm", "rightArm", "leftHand", "rightHand"],
  }), walk, clock);
}
