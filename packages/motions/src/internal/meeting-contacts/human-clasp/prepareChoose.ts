import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanClaspCandidateFrames } from "../../body-kinematics/prepareHumanClaspCandidateFrames";
import { prepareHumanGraspSearch } from "../../body-kinematics/prepareHumanGraspSearch";
import { prepareOffset as humanHandPrepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import { prepareRotation } from "../../hand-placement/human-hand/prepareRotation";
import { preparePlaceHumanHandSurface } from "../../hand-placement/preparePlaceHumanHandSurface";
import { between as humanClaspClearanceBetween } from "../human-clasp-clearance/between";
import { prepareDigits as humanClaspClearancePrepareDigits } from "../human-clasp-clearance/prepareDigits";
import { prepareForearm as humanClaspClearancePrepareForearm } from "../human-clasp-clearance/prepareForearm";
import { BANDS as HUMAN_CLASP_BANDS } from "./BANDS";
import type { IAdmitted } from "./IAdmitted";
import type { IChoice as IHumanClaspChoice } from "./IChoice";
import type { IChooseBest } from "./IChooseBest";
import type { IHand as IHumanClaspHand } from "./IHand";
import { REACHED as HUMAN_CLASP_REACHED } from "./REACHED";
import { TURNS as HUMAN_CLASP_TURNS } from "./TURNS";
import { arc } from "./arc";

/*
 * Two people's hands clasping each other, palm on palm: the open hand each
 * offers, the turn each hand takes in its palm's plane, chosen for both
 * together, and the partner's hand as the colliders the fingers close on.
 *
 * The offered hand is flat with the thumb's three joints extended to the end of
 * their ranges, the first web space opened to take the partner's hand, the
 * thumb clear of the fingers and of the partner's wrist before it closes over
 * the partner's hand (Napier 1956, the power grip's thumb closing last).
 * Measured on the sweep's bodies, a thumb extended at its base alone lies 1 to
 * 2 mm inside the partner's wrist at the turn both low elbows take, and one at
 * its resting flexion 9 mm inside.
 *
 * The palms' contact fixes each hand only up to a turn about its palm's normal,
 * and the two turns decide where each hand's fingers lie on the other: with
 * both hands along the line between the shoulders, each hand's fingers run past
 * the partner's palm onto the partner's wrist and forearm, where a closing
 * finger meets the forearm instead of wrapping the hand. The pair of turns is
 * therefore chosen as a grasp planner chooses a grasp: a candidate whose open
 * hand already intersects an obstacle is rejected before closing (Miller and
 * Allen 2004, IEEE Robot. Autom. Mag. 11(4):110), and among the rest the one
 * the arms reach best is taken (Miller et al. 2003, Automatic grasp planning
 * using shape primitives). A turn is a candidate for an arm only when the arm
 * reaches it at the clasp and at the pump's top and bottom (`REACHED`), and of
 * those only the turns in the lowest upper-arm band of the Rapid Upper Limb
 * Assessment the arm attains (`BANDS`), so no clearance is bought with a raised
 * elbow or a wrist the pump takes past its range. Here a pair is clear when no
 * phalanx of either open hand, the capsule the closing curl moves
 * (`humanGripChain`), enters the other's forearm collider at the clasp; a
 * pair's error is the worse of the two arms' errors over the clasp and the
 * pump, the hand's miss plus the elbow's turn from its hanging hint
 * (`HumanGrasp.reachable`), so a clasp both arms take with the elbow low ranks
 * above one an arm reaches only by raising it; the smaller turns win ties by a
 * hundredth of a millimetre per degree. When no pair is clear, the pair with
 * the largest clearance is taken. Both partners compute the same choice from
 * the same two standing postures, enumerating the pairs in the order of their
 * subject ids, so each hand's fingers close on the hand the other actually
 * shows.
 *
 * The two hands then close one after the other in the same order, the second on
 * the first's closed digits, since two hands closing on each other at once have
 * no contact to stop on: each phalanx stops on the partner's hand, forearm or
 * digits (`closeHumanGrip`).
 */

/**
 * Choose both hands' turns about their palms' normals, with each palm socket
 * on the meeting point.
 *
 * @param side The shaking hand of both.
 * @param mine This person's hand.
 * @param theirs The partner's hand.
 * @param fixedAttitude The entering directions come from a fitted meeting and stay fixed.
 * @returns From the meeting point (world metres) and the pump's amplitude
 * about the point (metres; its top and bottom are keys of every fit), both
 * grips and their clearance.
 */
export function prepareChoose(
  side: AutoMovieHumanSide,
  mine: IHumanClaspHand,
  theirs: IHumanClaspHand,
  fixedAttitude: boolean = false,
): (meet: IAutoMovieVector3, amplitude: number) => IHumanClaspChoice {
  const turns: readonly number[] = fixedAttitude ? [0] : HUMAN_CLASP_TURNS;

  function prepareFits(
    hand: IHumanClaspHand,
  ): (
    meet: IAutoMovieVector3,
    amplitude: number,
  ) => IAutoMovieMotionHumanGrasp.IReach[] {
    const posture: IAutoMovieMotionHumanPosture = {
      ...hand.posture,
      joints: { ...hand.posture.joints, ...hand.offered },
    };
    const bend: IAutoMovieVector3 = AutoMovieMotionHumanBend.prepareHang(
      hand.body,
      side,
    )(posture);
    const search: ReturnType<ReturnType<typeof prepareHumanGraspSearch>> =
      prepareHumanGraspSearch(hand.body, side)(posture, bend);
    const facing: IAutoMovieQuaternion = prepareRotation(side)({
      fingers: hand.fingers,
      palm: hand.palm,
    });
    const palm: IAutoMovieVector3 = humanHandPrepareOffset(
      hand.body,
      side,
      "palm",
      "flat",
    )().point;
    const placeOf: ReturnType<typeof preparePlaceHumanHandSurface> =
      preparePlaceHumanHandSurface(palm);
    const about: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> =
      AutoMovieEngineQuaternion.prepareAxisAngle(hand.palm);
    return (
      meet: IAutoMovieVector3,
      amplitude: number,
    ): IAutoMovieMotionHumanGrasp.IReach[] =>
      turns.map(
        (turn: number): IAutoMovieMotionHumanGrasp.IReach =>
          search(
            (angle: number): IAutoMovieMotionHumanHand.IWrist =>
              placeOf(
                meet,
                AutoMovieEngineQuaternion.normalize(
                  AutoMovieEngineQuaternion.multiply(about(angle), facing),
                ),
              ),
            [0],
            (
              wrist: IAutoMovieMotionHumanHand.IWrist,
            ): IAutoMovieMotionHumanGrasp.IKey[] =>
              [-amplitude, amplitude].map(
                (lift: number): IAutoMovieMotionHumanGrasp.IKey => ({
                  posture,
                  wrist: {
                    point: { ...wrist.point, y: wrist.point.y + lift },
                    rotation: wrist.rotation,
                  },
                  bend,
                }),
              ),
            [turn],
          ),
      );
  }

  // Enumerate in subject order, so both partners walk the same pairs.
  const swapped: boolean = theirs.subject < mine.subject;
  const [one, two]: [IHumanClaspHand, IHumanClaspHand] = swapped
    ? [theirs, mine]
    : [mine, theirs];
  const fitsOne: ReturnType<typeof prepareFits> = prepareFits(one);
  const fitsTwo: ReturnType<typeof prepareFits> = prepareFits(two);
  const framesOne: ReturnType<typeof prepareHumanClaspCandidateFrames> =
    prepareHumanClaspCandidateFrames(
      one.body,
      side,
      HUMAN_CLASP_REACHED,
      HUMAN_CLASP_BANDS,
    );
  const framesTwo: ReturnType<typeof prepareHumanClaspCandidateFrames> =
    prepareHumanClaspCandidateFrames(
      two.body,
      side,
      HUMAN_CLASP_REACHED,
      HUMAN_CLASP_BANDS,
    );
  const digitsOne: ReturnType<typeof humanClaspClearancePrepareDigits> =
    humanClaspClearancePrepareDigits(one.body, side);
  const digitsTwo: ReturnType<typeof humanClaspClearancePrepareDigits> =
    humanClaspClearancePrepareDigits(two.body, side);
  const forearmOne: ReturnType<typeof humanClaspClearancePrepareForearm> =
    humanClaspClearancePrepareForearm(one.body, side);
  const forearmTwo: ReturnType<typeof humanClaspClearancePrepareForearm> =
    humanClaspClearancePrepareForearm(two.body, side);
  return (meet: IAutoMovieVector3, amplitude: number): IHumanClaspChoice => {
    const a: IAutoMovieMotionHumanGrasp.IReach[] = fitsOne(meet, amplitude);
    const b: IAutoMovieMotionHumanGrasp.IReach[] = fitsTwo(meet, amplitude);
    // Each admitted fit with its digits and its forearm placed.
    function admitted(
      reaches: readonly IAutoMovieMotionHumanGrasp.IReach[],
      frames: ReturnType<typeof framesOne>,
      digits: ReturnType<typeof humanClaspClearancePrepareDigits>,
      forearm: ReturnType<typeof humanClaspClearancePrepareForearm>,
    ): IAdmitted[] {
      return frames.indices.map(
        (index: number, position: number): IAdmitted => ({
          reach: reaches[index]!,
          digits: digits(frames.bones[position]!),
          forearm: forearm(frames.bones[position]!),
        }),
      );
    }
    const aAdmitted: IAdmitted[] = admitted(
      a,
      framesOne(a),
      digitsOne,
      forearmOne,
    );
    const bAdmitted: IAdmitted[] = admitted(
      b,
      framesTwo(b),
      digitsTwo,
      forearmTwo,
    );
    let best: IChooseBest | undefined;
    for (const x of aAdmitted)
      for (const y of bAdmitted) {
        const clear: number = Math.min(
          humanClaspClearanceBetween(x.digits, y.forearm),
          humanClaspClearanceBetween(y.digits, x.forearm),
        );
        // Each hand's miss, millimetres of the hand, with its elbow's
        // departure from the hint carried the same way, as the arc the elbow
        // swings on its upper arm; the turns break ties.
        const cost: number =
          Math.max(
            x.reach.miss + arc(x.reach.departure, one.body.measure.upperArm),
            y.reach.miss + arc(y.reach.departure, two.body.measure.upperArm),
          ) +
          0.01 * (Math.abs(x.reach.turn) + Math.abs(y.reach.turn));
        const better: boolean =
          best === undefined ||
          (clear >= 0 && best.clear < 0) ||
          (clear >= 0 && best.clear >= 0 && cost < best.cost) ||
          (clear < 0 && best.clear < 0 && clear > best.clear);
        if (better) best = { first: x.reach, second: y.reach, clear, cost };
      }
    const first: IAutoMovieMotionHumanGrasp.IReach = best!.first;
    const second: IAutoMovieMotionHumanGrasp.IReach = best!.second;
    return {
      mine: swapped ? second : first,
      theirs: swapped ? first : second,
      clearance: best!.clear,
    };
  };
}
