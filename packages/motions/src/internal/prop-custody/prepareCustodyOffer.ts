import {
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareAlignHumanHandSurface,
} from "../hand-kinematics/prepareAlignHumanHandSurface";
import { prepareHumanLevelTrack } from "../prepared-tracks/prepareHumanLevelTrack";
import { FORWARD as AHEAD } from "../reference-frames/FORWARD";
import { UP } from "../reference-frames/UP";
import { prepareHumanTouchEffectorLocal } from "../touch-placement/prepareHumanTouchEffectorLocal";
import type { ICustodyOffer } from "./prepare-custody-offer/ICustodyOffer";

/**
 * Keep the held prop upright, using its actual grip offset to orient the offer
 * before fitting the arm. The grip socket's target position stays fixed.
 */
export function prepareCustodyOffer(
  body: IAutoMovieMotionHumanBody,
  held: IAutoMovieMotionHumanHeld.IHeld,
  frame: IAutoMovieRigidTransform,
  end: number,
): ICustodyOffer {
  const rest: IAutoMovieMotionHumanTouchEffector.ILocalResult =
    prepareHumanTouchEffectorLocal(body, held.side)({
      surface: "grip",
      shape: "relaxed",
    }).value;
  const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    held.frame.rotation,
    UP,
  );
  const socketFromHand: IAutoMovieQuaternion = prepareAlignHumanHandSurface({
    normal: UP,
    forward: AHEAD,
  })(rest);
  const axisInSocket: IAutoMovieVector3 =
    AutoMovieEngineQuaternion.rotateVector(socketFromHand, axis);
  const correction: IAutoMovieQuaternion = AutoMovieEngineMath.rotationBetween(
    AutoMovieEngineQuaternion.rotateVector(frame.rotation, axisInSocket),
    UP,
  );
  return {
    frame: {
      position: frame.position,
      rotation: AutoMovieEngineQuaternion.multiply(correction, frame.rotation),
    },
    level: prepareHumanLevelTrack({
      start: 0,
      end,
      bone: `${held.side}Hand`,
      axis,
    }),
  };
}
