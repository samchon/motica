import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPose,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { prepareHumanExerciseKeys } from "../exercise-keys/prepareHumanExerciseKeys";
import { joinHumanParts } from "../part-composition/joinHumanParts";

/**
 * Prepare exercise postures, bearing windows and an existing one-hand grip.
 */
export function poseExercise<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanPose.IExercise<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { phases, support, load }: IAutoMovieMotionHumanPose.IExercise<Instant> = props;
  const carry: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry<Instant | "start" | "end">> | undefined =
    load === undefined
      ? undefined
      : AutoMovieMotionHumanCustody.prepareCarry<Instant | "start" | "end">(context, {
          phases,
          prop: load.prop,
          sides: [load.hand ?? "right"],
          start: "start",
          end: "end",
        });
  // Source: AutoMovie f49a2d2e0, exercise/workout/WorkoutLoad.ts (one hand).
  const fingers: IAutoMovieMotionHumanPosture["joints"] | undefined =
    carry?.value?.holds[0]?.fingers;
  const shapes: readonly IAutoMovieMotionHumanBase.ISupportKey<Instant>[] =
    fingers === undefined
      ? props.keys
      : props.keys.map(
          (key: IAutoMovieMotionHumanBase.ISupportKey<Instant>): IAutoMovieMotionHumanBase.ISupportKey<Instant> => ({
            ...key,
            posture: {
              ...key.posture,
              joints: { ...key.posture.joints, ...fingers },
            },
          }),
        );
  const posed: ReturnType<typeof poseExercise<Instant>> =
    support === undefined
      ? AutoMovieMotionHumanPose.keysResult(context, {
          phases,
          keys: prepareHumanExerciseKeys(context, shapes),
        })
      : AutoMovieMotionHumanBase.support(context, {
          ...support,
          phases,
          keys: shapes,
        });
  if (carry === undefined) return posed;
  const warnings: readonly IAutoMovieMotionError[] = [...(carry.warnings ?? []), ...(posed.warnings ?? [])];
  const notices: Pick<ReturnType<typeof poseExercise<Instant>>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (!posed.success)
    return {
      ...posed,
      errors: carry.success ? posed.errors : [...carry.errors, ...posed.errors],
      ...notices,
    };
  const value: IAutoMovieMotionHumanPreparedPart = carry.value === null
    ? posed.value : joinHumanParts([posed.value, carry.value]);
  return { ...carry, value, ...notices };
}
