import { AutoMovieEngineMotionFrame } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanFrameDifference } from "./prepareHumanFrameDifference";
import type { HumanFrameBefore } from "./HumanFrameBefore";
import type { HumanFrameDelay } from "./HumanFrameDelay";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import type { HumanPostureAt } from "./HumanPostureAt";
import type { IHumanFrameScope } from "./IHumanFrameScope";
import type { IEntityReader } from "./IEntityReader";
import type { EntityStage } from "./EntityStage";
import type { IHumanFrameSolves } from "./IHumanFrameSolves";
import type { IPreparedHumanFrameReader } from "./IPreparedHumanFrameReader";
import { prepareFirstHumanBinding } from "./prepareFirstHumanBinding";
import { prepareFrameTargetTransform } from "./prepareFrameTargetTransform";
import { prepareHumanFrameEntity } from "./prepareHumanFrameEntity";
import { prepareHumanFrameScope } from "./prepareHumanFrameScope";
import { solveHumanFramePlaces } from "./solveHumanFramePlaces";
import { isHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";

/**
 * Bind an authored target for reads at action seconds.
 * The reader adds the action offset before asking its entity readers.
 * A reaction delay applies to another performer's displayed pose.
 */
export function prepareHumanFrameReader(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
  delay?: HumanFrameDelay,
): (before?: HumanFrameBefore) => IPreparedHumanFrameReader {
  const solves: IHumanFrameSolves = solveHumanFramePlaces(context, target);
  const entity: EntityStage = prepareHumanFrameEntity(context, target, solves);
  const scoped: ReturnType<typeof prepareHumanFrameScope> =
    prepareHumanFrameScope(context, delay);
  const offset: number = context.offset;
  return (before?: HumanFrameBefore): IPreparedHumanFrameReader => {
    const scope: IHumanFrameScope = scoped(before);
    const read: IEntityReader = entity({ before, scope, delay: delay ?? 0 });
    const at: () => HumanFrameAtResult = prepareFirstHumanBinding((): HumanFrameAtResult =>
      prepareFrameTargetTransform(scope, read),
    );
    // Lookup distinguishes a missing performance subject from structural
    // corruption. Locate a missing subject at the requested film second.
    function observe<T>(t: number, get: () => T): IAutoMovieResult<T, IAutoMovieMotionError, null> {
      try {
        return readHumanValidation(context, get, t);
      } catch (error: unknown) {
        if (!isHumanMotionAbort(error) || typeof error.value !== "string" ||
            !isHumanMissing(error, "prop", error.value)) throw error;
        return humanValidationFailure(context, [error], t);
      }
    }
    function atFilm(film: number, t: number, input?: HumanPostureAt): ReturnType<HumanFrameAtResult> {
      const placed: ReturnType<typeof observe<ReturnType<HumanFrameAtResult>>> =
        observe(t, (): ReturnType<HumanFrameAtResult> => at()(film, input));
      return placed.success ? placed.value : placed;
    }
    const sample: () => IPreparedHumanFrameReader["sample"] =
      prepareFirstHumanBinding((): IPreparedHumanFrameReader["sample"] => {
        if (read.fixed !== undefined) {
          type Sample = ReturnType<ReturnType<typeof AutoMovieEngineMotionFrame.prepareSample<HumanPostureAt>>>;
          const fixed: () => Sample = prepareFirstHumanBinding((): Sample =>
            AutoMovieEngineMotionFrame.prepareSample(scope, read.shape)(read.fixed!));
          return (t: number, input?: HumanPostureAt): ReturnType<IPreparedHumanFrameReader["sample"]> =>
            observe(t, (): IAutoMovieMotionFrameSample => fixed()(offset + t, input));
        }
        return prepareHumanFrameDifference(offset, atFilm);
      });
    return {
      pose: (t: number, input?: HumanPostureAt): IAutoMovieRigidTransform => {
        const pose: ReturnType<HumanFrameAtResult> = at()(offset + t, input);
        if (!pose.success)
          throw new Error("An admitted frame lost its transform during playback.", { cause: pose });
        return pose.value;
      },
      at: (t: number, input?: HumanPostureAt): ReturnType<HumanFrameAtResult> =>
        atFilm(offset + t, t, input),
      sample: (t: number, input?: HumanPostureAt): ReturnType<IPreparedHumanFrameReader["sample"]> =>
        sample()(t, input),
    };
  };
}
