import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IStance as IPickUpPostureStance } from "../pickup/pick-up-posture/IStance";
import { prepareReaches as pickUpPosturePrepareReaches } from "../pickup/pick-up-posture/prepareReaches";
import { preparePickUpPostureShoulder } from "../prop-handling/preparePickUpPostureShoulder";
import { NEARER } from "./human-reach-stance/NEARER";
import { choose as humanReachStanceChoose } from "./human-reach-stance/choose";
import { entered as humanReachStanceEntered } from "./human-reach-stance/entered";

/**
 * The body a hand works from when its wrist must reach a set of stops, chosen
 * as a pick up chooses the body it grasps from (`pickUpStance`): the entry's
 * where its arm reaches every stop, else the entry lowered toward the farthest
 * stop by the bend law's stoop or squat, or a seated body leaned
 * (`pickUpPosture.lowered`), then turned toward it (`pickUpAdjust.turned`),
 * then, from a standing body, one adjustment step toward it
 * (`pickUpAdjustStepped`): the first of these from which the arm reaches every
 * stop. Whole-body reaching apportions the movement among the legs, the trunk
 * and the arm with the hand on its target (Sha and Thomas 2011,
 * arXiv:1108.1940), and a hand's own refusal of a place beyond the arm asks the
 * person to bend or step closer first. A put down reads it at its placement
 * and along an aperture's passage, a carrier draw at its drawn wrist.
 * Parameter context: The action's context; its entry is the body's start.
 * Parameter side: The working arm.
 * Parameter rotation: The working hand's world rotation at the stops.
 * Parameter stops: The wrist's stops, world metres.
 * Returns: The stance, or null where the entry's arm reaches every stop; the
 * last stance tried where none reaches them all, which the action's own reach
 * checks then refuse.
 */
export function humanReachStance(
  context: IAutoMovieMotionHumanActionContext<object>,
  side: AutoMovieHumanSide,
  rotation: IAutoMovieQuaternion,
  stops: readonly IAutoMovieVector3[],
): IAutoMovieResult<IPickUpPostureStance | null, IAutoMovieMotionError, null> {
  const reachesFrom: ReturnType<typeof pickUpPosturePrepareReaches> =
    pickUpPosturePrepareReaches(context, side);
  function reachesAll(posture: IAutoMovieMotionHumanPosture): boolean {
    const reaches: (wrist: IAutoMovieMotionHumanHand.IWrist) => boolean =
      reachesFrom(posture);
    return stops.every((point: IAutoMovieVector3): boolean =>
      reaches({ point, rotation }),
    );
  }
  if (reachesAll(context.entry.posture)) return { success: true, value: null };
  const shoulder: IAutoMovieVector3 = preparePickUpPostureShoulder(
    context,
    side,
  )(context.entry.posture);
  let farthest: IAutoMovieVector3 = stops[0]!;
  for (const stop of stops)
    if (
      AutoMovieEngineVector3.distance(stop, shoulder) >
      AutoMovieEngineVector3.distance(farthest, shoulder)
    )
      farthest = stop;
  // The lowering brings the shoulder within the arm of the farthest stop,
  // then within the bend law's reach of it while another stop is still
  // beyond (`NEARER`); the turn and the step go toward it too.
  const arm: number =
    context.body.measure.upperArm + context.body.measure.forearm;
  const chosen: ReturnType<typeof humanReachStanceChoose<boolean>> = humanReachStanceChoose(context, side, {
    lower: farthest,
    nearer: NEARER.map((ratio: number): number => ratio * arm),
    entry: {
      stance: humanReachStanceEntered(context.entry.posture),
      result: false,
    },
    probe: (stance: IPickUpPostureStance): boolean =>
      reachesAll(stance.posture),
    toward: (): IAutoMovieVector3 => farthest,
    reaches: (tested: boolean): boolean => tested,
  });
  return chosen.success ? { ...chosen, value: chosen.value.stance } : chosen;
}
