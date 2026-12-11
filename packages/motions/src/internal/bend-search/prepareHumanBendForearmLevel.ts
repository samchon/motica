import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import type { IHumanBendArmPreset } from "./IHumanBendArmPreset";
import type { IHumanBendChain } from "./IHumanBendChain";
import type { IHumanBendFixed as IFixed } from "./IHumanBendFixed";
import type { IHumanBendMoment as IMoment } from "./IHumanBendMoment";
import type {
  IHumanBendSearchCandidate,
} from "./IHumanBendSearchCandidate";
import {
  prepareHumanBendLevelSolver,
} from "./prepareHumanBendLevelSolver";

/** Place the elbow as close as admitted to wrist height. */
export function prepareHumanBendForearmLevel(
  props: IFixed,
  preparePreset: IHumanBendArmPreset,
): (moment: IMoment) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const outward: IAutoMovieVector3 = {
    x: props.side === "left" ? 1 : -1,
    y: 0,
    z: 0,
  };
  const length: number = props.body.measure.upperArm;
  return prepareHumanBendLevelSolver(
    props,
    preparePreset,
    "forearm",
    "forearm",
    (_chain: IHumanBendChain, moment: IMoment): number => moment.point.y,
    (moment: IMoment) => {
      // The arm's own side, level, in the trunk's heading.
      const out: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        humanPostureHeading({
          yaw: moment.posture.yaw,
          pitch: moment.posture.pitch ?? 0,
          roll: moment.posture.roll ?? 0,
        }),
        outward,
      );
      return (candidate: IHumanBendSearchCandidate): number =>
        // Upper-arm lengths in from the farthest out an elbow stands.
        1 -
        AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.subtract(candidate.elbow, moment.point),
          out,
        ) /
          length;
    },
  );
}
