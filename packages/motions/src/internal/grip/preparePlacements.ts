import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareCarriedBy } from "./prepareCarriedBy";
import { rests } from "./rests";

/**
 * The world motions of the prop just gripped to each later stage that lays it
 * on a fixed world frame and moves it (`carriedBy`). The hand rides each
 * rigidly (`rigid`), so the grasp is chosen where the arm also holds the hand
 * at every one of them, as a lift's raised place. A stage that keeps the prop
 * where it was closed on (a load phase's hold) asks nothing of the grasp beyond
 * its closure.
 */
export function preparePlacements<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IOn<Instant>,
  prop: string,
): (t: number) => IAutoMovieResult<IAutoMovieRigidTransform[], IAutoMovieMotionError, null> {
  const stages: [number, ReturnType<typeof prepareCarriedBy>][] = [];
  for (const stage of props.stages ?? [])
    stages.push([props.phases.time(stage.start), prepareCarriedBy(context, stage, prop)]);
  return (t: number): IAutoMovieResult<IAutoMovieRigidTransform[], IAutoMovieMotionError, null> => {
    const value: IAutoMovieRigidTransform[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    const errors: IAutoMovieMotionError[] = [];
    for (const [time, carried] of stages) {
      if (time < t) continue;
      const motion: ReturnType<typeof carried> = carried(t);
      warnings.push(...(motion.warnings ?? []));
      if (!motion.success) errors.push(...motion.errors);
      else if (motion.value !== undefined && !rests(motion.value)) value.push(motion.value);
    }
    return errors.length === 0
      ? { success: true, value, warnings }
      : { success: false, value: null, errors, warnings };
  };
}
