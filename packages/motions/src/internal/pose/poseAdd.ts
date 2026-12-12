import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPose,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanInfluenceKeys } from "../motion-influence/humanInfluenceKeys";
import type { IHumanTrackKeys } from "../prepared-tracks/IHumanTrackKeys";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import type { IAdded } from "./IAdded";
import type { IRead } from "./IRead";
import { degrees } from "./degrees";

/**
 * Adds clinical angles over the posture before them through a window: a
 * startle's neck flexion, a fist's curl, a stage's angles over a fall.
 */
export function poseAdd<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanPose.IAdd<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const timing: ReturnType<typeof props.phases.influence> = props.phases.influence(props);
  if (!timing.success) return timing;
  const window: IHumanTrackKeys = humanInfluenceKeys(timing.value);
  const added: readonly IAdded[] = degrees(context, props.angles);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: added.map(
      ({ bone, angles }: IAdded): IAutoMovieMotionHumanPreparedJoint =>
        prepareHumanJointTrack({
          ...window,
          bone,
          blend: "add",
          angles: [
            {
              type: "stop",
              time: window.start,
              value: {
                x: angles[0].value,
                y: angles[1].value,
                z: angles[2].value,
              },
            },
          ],
        }),
    ),
    variations: added.flatMap(
      ({ angles }: IAdded): IAutoMovieMotionHumanVariation.IUse[] =>
        angles.flatMap(({ uses }: IRead): IAutoMovieMotionHumanVariation.IUse[] => [...uses]),
    ),
  });
  return { ...timing, value };
}
