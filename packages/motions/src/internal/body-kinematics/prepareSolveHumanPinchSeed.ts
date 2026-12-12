import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import type { IHumanPinchSeed } from "../hand-kinematics/IHumanPinchSeed";
import { prepareSeed } from "./prepare-solve-human-pinch-seed/prepareSeed";

/**
 * The precision pinch: the thumb and index pads opposed along one axis, an
 * item's width apart (pad-to-pad opposition, Napier 1956, J. Bone Joint Surg.
 * 38-B:902; Cutkosky 1989, IEEE Trans. Robot. Autom. 5:269, where the two pads
 * press on parallel faces along their common normal), solved on the neutral
 * wrist so every user turns the result onto its own item.
 *
 * This solves the digits: every free axis of every joint of the thumb (the
 * carpometacarpal's flexion, abduction and the twist that pronates it into
 * opposition, the metacarpophalangeal and the interphalangeal) and of the
 * index (the knuckle's flexion and abduction, the middle and end joints),
 * together, by one damped task-priority descent on the engine's kinematics
 * (`AutoMovieEngineKinematics.fitDigitDescent`). The first task is the pinch:
 * the two pad normals opposed and the index pad's normal along the line
 * between the pads (each misalignment an arc on the distal phalanx), and the
 * pads the width apart along it. The second, bettered only in what the pinch
 * leaves free, keeps the index's end joint following its middle joint
 * (`HUMAN_DIGIT_COUPLING`). The descent starts from the "ok" emblem with the
 * three idle fingers curled away, so the seed is deterministic for its input.
 * Separable coordinates reuse the posed pad frames for analytic columns.
 * Coupled range projections, including thumb opposition at the base, keep
 * the descent's finite differences.
 *
 * `solveHumanPinch` places a box on the seed.
 * Parameter body: The body.
 * Parameter side: The hand.
 * Returns: The reader of the seed from the distance between the pads, metres;
 * `met` false where the pads cannot oppose at the width, the digits then the
 * nearest the descent reaches.
 */
export function prepareSolveHumanPinchSeed(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (width: number) => IHumanPinchSeed {
  try {
    return prepareSeed(body, side);
  } catch (refused) {
    // An invalid rig is reported when this reader is used for a width.
    return (): IHumanPinchSeed => {
      throw refused;
    };
  }
}
