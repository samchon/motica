import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanComposed,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
} from "@automovie/interface";

import type { IHumanFrame } from "../human-performance-reading/IHumanFrame";
import type { IHumanFramePerson } from "./IHumanFramePerson";
import { preparePosedHumanFrame } from "./preparePosedHumanFrame";
import { prepareReadHumanDisplay } from "./prepareReadHumanDisplay";

/**
 * A person at a film second: what the last action entered shows. It is the only
 * place a performance evaluates a person, and it keeps nothing between reads.
 *
 * After an action the body keeps its base with quiet movement during free
 * standing or seated holds. An action chosen through the entry allowance
 * is shown from its entry, where its transition and its holds apply, never a
 * hair before it.
 */
export function prepareReadHumanFrame(
  person: IHumanFramePerson,
): (
  t: number,
  channels?: readonly AutoMovieMotionHumanChannel[],
  near?: IAutoMovieMotionHumanComposed.INear,
  entering?: number,
) => IHumanFrame {
  const { body } = person.performer;
  const posed: (posture: IAutoMovieMotionHumanPosture) => IAutoMoviePose =
    preparePosedHumanFrame(body);
  const joints: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const joint of person.standing.joints)
    joints[joint.bone] = [
      joint.flexion ?? 0,
      joint.abduction ?? 0,
      joint.twist ?? 0,
    ];
  const standing: Pick<IHumanFrame, "posture" | "pose"> = {
    posture: { ...person.initial, joints },
    pose: person.standing,
  };
  return prepareReadHumanDisplay(
    person,
    (time, segment, channels, near, entering, _held, requested): IHumanFrame => {
      if (segment === undefined) return { time, ...standing, fits: undefined };
      const { posture, fits }: IAutoMovieMotionHumanComposed.IShown =
        segment.composed.read(time, channels, near, entering);
      const idle = person.idle;
      const quiet = idle?.at(segment.end, requested);
      const shown: IAutoMovieMotionHumanPosture =
        quiet === undefined ? posture : idle!.add(posture, quiet);
      return { time, posture: shown, pose: posed(shown), fits };
    },
  );
}
