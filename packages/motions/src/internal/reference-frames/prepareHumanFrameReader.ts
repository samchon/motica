import { AutoMovieEngineMotionFrame, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { HumanFrameBefore } from "./HumanFrameBefore";
import type { HumanFrameDelay } from "./HumanFrameDelay";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import type { HumanPostureAt } from "./HumanPostureAt";
import type { IHumanFrameEntityReader } from "./IHumanFrameEntityReader";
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
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { requireHumanValidation } from "../human-refusal-diagnostics/requireHumanValidation";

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
    const supplied: IHumanFrameScope = scoped(before);
    const providers = new Map<
      string,
      IHumanFrameEntityReader
    >();
    const scope: IHumanFrameScope = {
      actor: supplied.actor,
      reader: (
        subject: string,
      ): IHumanFrameEntityReader => {
        const known: IHumanFrameEntityReader | undefined = providers.get(subject);
        if (known !== undefined) return known;
        const bound: IHumanFrameEntityReader = supplied.reader(subject);
        providers.set(subject, bound);
        return bound;
      },
    };
    const read: IEntityReader = entity({ before, scope, delay: delay ?? 0 });
    const at: () => HumanFrameAtResult = prepareFirstHumanBinding((): HumanFrameAtResult =>
      prepareFrameTargetTransform(scope, read),
    );
    function atResult(t: number, input?: HumanPostureAt): ReturnType<HumanFrameAtResult> {
      const placed: ReturnType<typeof readHumanValidation<ReturnType<HumanFrameAtResult>>> =
        readHumanValidation(context, (): ReturnType<HumanFrameAtResult> => at()(offset + t, input), t);
      return placed.success ? placed.value : placed;
    }
    const sample: () => IPreparedHumanFrameReader["sampleResult"] =
      prepareFirstHumanBinding((): IPreparedHumanFrameReader["sampleResult"] => {
        if (read.fixed !== undefined) {
          const fixed: IPreparedHumanFrameReader["sample"] =
            AutoMovieEngineMotionFrame.prepareSample(scope, read.shape)(read.fixed);
          return (t: number, input?: HumanPostureAt): ReturnType<IPreparedHumanFrameReader["sampleResult"]> =>
            readHumanValidation(context, (): IAutoMovieMotionFrameSample => fixed(offset + t, input), t);
        }
        const step: number = AutoMovieEngineMotionFrame.STEP;
        const difference: ReturnType<typeof AutoMovieEngineMotionFrame.prepareDifference> =
          AutoMovieEngineMotionFrame.prepareDifference(step);
        // A provider can reuse the same storage on its next read.
        function copy(frame: IAutoMovieRigidTransform): IAutoMovieRigidTransform {
          return {
            position: AutoMovieEngineVector3.copy(frame.position),
            rotation: AutoMovieEngineQuaternion.copy(frame.rotation),
          };
        }
        return (t: number, input?: HumanPostureAt): ReturnType<IPreparedHumanFrameReader["sampleResult"]> => {
          const center: ReturnType<HumanFrameAtResult> = atResult(t, input);
          if (!center.success) return center;
          const here: IAutoMovieRigidTransform = copy(center.value);
          const earlier: ReturnType<HumanFrameAtResult> = atResult(t - step, input);
          if (!earlier.success) return withContactWarnings(earlier, center);
          const prior: IAutoMovieRigidTransform = copy(earlier.value);
          const later: ReturnType<HumanFrameAtResult> = atResult(t + step, input);
          if (!later.success) return withContactWarnings(later, center, earlier);
          return withContactWarnings({
            ...later, value: difference(prior, here, later.value),
          }, center, earlier);
        };
      });
    return {
      at: (t: number, input?: HumanPostureAt): IAutoMovieRigidTransform =>
        requireHumanValidation(at()(offset + t, input)),
      atResult,
      sample: (t: number, input?: HumanPostureAt): IAutoMovieMotionFrameSample =>
        requireHumanValidation(sample()(t, input)),
      sampleResult: (t: number, input?: HumanPostureAt): ReturnType<IPreparedHumanFrameReader["sampleResult"]> =>
        sample()(t, input),
    };
  };
}
