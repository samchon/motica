import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBend,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanBendTrunk } from "../bend-search/prepareHumanBendTrunk";
import { prepareHumanHandMovingTarget } from "../hand-kinematics/prepareHumanHandMovingTarget";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import type { ICatchObjectFingers } from "./prepare-catch-object-fingers/ICatchObjectFingers";
import type { ICatchObjectFingersBest } from "./prepare-catch-object-fingers/ICatchObjectFingersBest";

/**
 * Rank the palm rolls for one catching hand by the displayed arm's strain.
 * Parameter input: The catcher and ball geometry, and any worn-glove correction.
 * Returns: Each hand's reader of the selected finger direction from the
 * outward normal and ball centre, upward first when equivalent.
 */
export function prepareCatchObjectFingers(
  input: ICatchObjectFingers,
): (side: AutoMovieHumanSide) => (
  outward: IAutoMovieVector3,
  meet: IAutoMovieVector3,
) => IAutoMovieVector3 {
  const {
    body,
    standing,
    yaw,
    radius,
    rolls,
    pocketPoint,
  } = input;

  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const forward: IAutoMovieVector3 = prepareHumanFramePoint({
    origin: { x: 0, y: 0, z: 0 },
    yaw,
  })({ x: 0, y: 0, z: 1 });
  const trunkOf = prepareHumanBendTrunk(body);
  return (side: AutoMovieHumanSide) => {
    const hand = prepareHumanHandMovingTarget(body, side, {
      surface: "palm",
      shape: "relaxed",
    });
    const trunk: IAutoMovieMotionHumanBend.ITrunk = trunkOf(standing);
    const solve: AutoMovieMotionHumanBend.PresetReader = AutoMovieMotionHumanBend.prepareSolve({
      body,
      side,
      fallback: "hang",
    });
    const strainOf = AutoMovieMotionHumanBend.prepareStrain({ body, side });
    // Negating the left rolls gives equivalent turns in mirrored order.
    const degrees = rolls.map((roll) =>
      side === "left" && roll !== 0 ? -roll : roll,
    );
    return (
      outward: IAutoMovieVector3,
      meet: IAutoMovieVector3,
    ): IAutoMovieVector3 => {
      const across: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        up,
        AutoMovieEngineVector3.scale(
          outward,
          AutoMovieEngineVector3.dot(up, outward),
        ),
      );
      const first: IAutoMovieVector3 =
        AutoMovieEngineVector3.length(across) > 1e-6
          ? AutoMovieEngineVector3.normalize(across)
          : forward;
      const back: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        meet,
        AutoMovieEngineVector3.scale(outward, radius),
      );
      let best: ICatchObjectFingersBest = {
        fingers: first,
        strain: Infinity,
      };
      const turn = AutoMovieEngineQuaternion.prepareAxisAngle(outward);
      for (const roll of degrees) {
        const fingers: IAutoMovieVector3 =
          AutoMovieEngineQuaternion.rotateVector(turn(roll), first);
        const frame: ReturnType<typeof hand.frame> = hand.frame(
          standing,
          outward,
          fingers,
        );
        const point: IAutoMovieVector3 = pocketPoint(back, frame.rotation);
        const moment = {
          posture: standing,
          trunk,
          point: frame.place(point).point,
          rotation: frame.rotation,
        };
        const strain: number = strainOf(moment, solve(moment).value);
        if (strain < best.strain - 1e-9) best = { fingers, strain };
      }
      return best.fingers;
    };
  };
}
