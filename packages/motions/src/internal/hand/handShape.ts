import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointPose,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionInfluence,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { humanInfluenceKeys } from "../motion-influence/humanInfluenceKeys";
import type { IHumanTrackKeys } from "../prepared-tracks/IHumanTrackKeys";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { FINGERS } from "./FINGERS";
import { RAMP } from "./RAMP";

/**
 * Holds the fingers in a named shape (a fist, a flat palm, a point) over a
 * window, blended in and out.
 */
export function handShape<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IShaping<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const influence: ReturnType<typeof props.phases.influence> =
    props.end === undefined
      ? { success: true, value: held(props.phases.time(props.start), props.phases.end) }
      : props.phases.influence({ start: props.start, end: props.end });
  if (!influence.success) return influence;
  const window: IHumanTrackKeys = humanInfluenceKeys(influence.value);
  // A copy: the curl replaces entries of the shape's own table.
  const target: IAutoMovieMotionHumanPosture["joints"] = {
    ...HumanHandShape(props.side, props.shape),
  };
  const curl: number = props.curl ?? 0;
  if (curl !== 0)
    for (const digit of FINGERS)
      for (const bone of AutoMovieEngineKinematics.humanoidDigitBones(
        `${props.side}${digit}`,
      )) {
        const [flexion, abduction, twist]: NonNullable<typeof target[typeof bone]> = target[bone] ?? [0, 0, 0];
        target[bone] = [flexion + curl, abduction, twist];
      }
  const bones: readonly AutoMovieHumanoidBone[] = Object.keys(
    target,
  ) as AutoMovieHumanoidBone[];
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: bones.map(
      (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanPreparedJoint => {
        // The range clamp a curl past it ends at, once, since a fully
        // weighted replacement is written as it is.
        const kept: IAutoMovieJointPose = context.body.projection.values(
          bone,
          ...target[bone]!,
        );
        return prepareHumanJointTrack({
          ...window,
          bone,
          blend: "replace",
          angles: [
            {
              type: "stop",
              time: window.start,
              value: {
                x: kept.flexion ?? 0,
                y: kept.abduction ?? 0,
                z: kept.twist ?? 0,
              },
            },
          ],
        });
      },
    ),
  });
  return { ...influence, value };

  function held(start: number, end: number): IAutoMovieMotionInfluence {
    return { start, end, rise: RAMP * (end - start), fall: 0, peak: 1 };
  }
}
