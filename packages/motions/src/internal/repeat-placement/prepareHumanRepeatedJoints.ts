import type { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanRepeat,
  IAutoMovieMotionHumanRepeatJoint,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import type { IHumanStrokeClock } from "./IHumanStrokeClock";
import type { IJointStrokeKey } from "./IJointStrokeKey";
import { JOINT_ORBIT_RATIOS } from "./JOINT_ORBIT_RATIOS";
import { JOINT_ORBIT_WEIGHTS } from "./JOINT_ORBIT_WEIGHTS";
import { JOINT_SWING_WEIGHTS } from "./JOINT_SWING_WEIGHTS";
import { ZERO_JOINT_ANGLES } from "./ZERO_JOINT_ANGLES";
import { humanStrokeClock } from "./humanStrokeClock";
import { humanStrokeDecisive } from "./humanStrokeDecisive";
import { humanStrokeStops } from "./humanStrokeStops";

/** Prepare a repeated swing or orbit as additive joint tracks. */
export function prepareHumanRepeatedJoints<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanRepeat.IOf<Instant>,
  start: number,
  end: number,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const stroke: IAutoMovieMotionHumanRepeatJoint =
    props.stroke as IAutoMovieMotionHumanRepeatJoint;
  const timing: ReturnType<typeof humanStrokeClock> = humanStrokeClock(context, {
    count: props.count,
    start,
    end,
    ...(props.envelope === undefined ? {} : { envelope: props.envelope }),
  });
  if (!timing.success) return timing;
  const clock: IHumanStrokeClock = timing.value;
  const orbit: IAutoMovieMotionHumanJoints.Angles | undefined = stroke.orbit;
  const weights: readonly (readonly [number, number])[] =
    orbit === undefined ? JOINT_SWING_WEIGHTS : JOINT_ORBIT_WEIGHTS;
  const times: number[] = humanStrokeStops(
    clock,
    orbit === undefined ? undefined : JOINT_ORBIT_RATIOS,
  );
  const keys: IJointStrokeKey[] = times.map(
    (time: number, k: number): IJointStrokeKey => {
      const phase: number = k % weights.length;
      const [primary, secondary] = weights[phase]!;
      const amplitude: number =
        phase === 0 ? 0 : clock.amplitudes[Math.floor(k / weights.length)]!;
      return {
        type: phase === 0 || orbit === undefined ? "stop" : "pass",
        time,
        primary: primary * amplitude,
        secondary: secondary * amplitude,
      };
    },
  );
  const bones: AutoMovieHumanoidBone[] = Object.keys(
    orbit === undefined ? stroke.angles : { ...stroke.angles, ...orbit },
  ) as AutoMovieHumanoidBone[];
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: bones.map(
      (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanPreparedJoint => {
        const angles: readonly [number, number, number] =
          stroke.angles[bone] ?? ZERO_JOINT_ANGLES;
        const shifted: readonly [number, number, number] =
          orbit?.[bone] ?? ZERO_JOINT_ANGLES;
        return prepareHumanJointTrack({
          start,
          end,
          bone,
          blend: "add",
          angles: keys.map(
            ({
              type,
              time,
              primary,
              secondary,
            }: IJointStrokeKey): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
              type,
              time,
              value: {
                x: angles[0] * primary + shifted[0] * secondary,
                y: angles[1] * primary + shifted[1] * secondary,
                z: angles[2] * primary + shifted[2] * secondary,
              },
            }),
          ),
        });
      },
    ),
    events:
      props.events === undefined
        ? []
        : humanStrokeDecisive(stroke, clock).map(
            (time: number, n: number): IAutoMovieMotionEvent => ({
              name: `${props.events}${n + 1}`,
              time,
            }),
          ),
    variations: clock.variations,
  });
  return { ...timing, value };
}
