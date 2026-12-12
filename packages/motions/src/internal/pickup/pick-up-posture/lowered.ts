import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBendLower,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareLowering } from "../../bend-lowering/bend/prepareLowering";
import { prepareBendLowerFold } from "../../bend-lowering/prepareBendLowerFold";
import { prepareBendLowerLateralTilt } from "../../bend-lowering/prepareBendLowerLateralTilt";
import { prepareBendLowerLower } from "../../bend-lowering/prepareBendLowerLower";
import { prepareBendLowerStance } from "../../bend-lowering/prepareBendLowerStance";
import { preparePickUpPostureShoulder } from "../../prop-handling/preparePickUpPostureShoulder";
import { prepareHumanFrameLocal } from "../../reference-frames/prepareHumanFrameLocal";
import { chooseHumanTouchStance } from "../../touch-placement/chooseHumanTouchStance";
import { pickUpPostureLeaned } from "../pickUpPostureLeaned";
import type { IStance as IPickUpPostureStance } from "./IStance";
import type { Lowering as PickUpPostureLowering } from "./Lowering";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * The body a pick up reaches from, and the reach it reads.
 *
 * A grip the arm reaches from the posture the action is entered in is taken
 * from that posture. A grip it does not reach, from a standing body, is taken
 * by lowering the body the way the bend law lowers it, the strategy chosen from
 * the grip's height (`bend.lowering`): a stoop that inclines the trunk only as
 * far as the shoulder must come to the grip, a slight lean at a counter, a deep
 * one at a low shelf, a semi-squat below mid-shank and a squat where that
 * cannot reach, the hips moved back to keep the body over its feet. Whole-body
 * reaching apportions the movement among the legs, the trunk and the arm under
 * two constraints, the hand on the target and the centre of mass over the base
 * of support (Sha and Thomas 2011, arXiv:1108.1940), and the posture people
 * choose between a stoop and a squat depends on the height of what they take
 * (Burgess-Limerick et al. 2001, Hum Mov Sci 20:549). A grip a seated body does
 * not reach is taken by leaning the trunk forward from the seat, the feet and
 * the seat kept (`SEATED_LEAN`). A grip no lowering or lean reaches, or one
 * beyond the arm from a body that neither stands nor sits, is refused: the
 * person stands and steps closer first.
 */

/**
 * The entry's body lowered until the arm reaches a grip, the trunk leaned
 * toward a grip beside or behind the shoulder rather than pitched away from
 * it; a seated body is leaned instead.
 * Parameter context: The action's context; its entry posture is lowered.
 * Parameter side: The reaching arm.
 * Parameter grip: The grip point, world metres.
 * Parameter reach: How near the shoulder must come to the grip, metres; a palm
 * laid on it when absent (`bendLowerPitch`).
 * Returns: The lowered stance.
 * When the entry neither stands nor sits, or no
 * lowering or lean brings the shoulder within reach: the person stands and
 * steps closer first.
 */
export function lowered(
  context: IAutoMovieMotionHumanActionContext<object>,
  side: AutoMovieHumanSide,
  grip: IAutoMovieVector3,
  reach?: number,
): IAutoMovieResult<IPickUpPostureStance, IAutoMovieMotionError, null> {
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  if (context.entry.base.kind === "seated")
    return pickUpPostureLeaned(context, side, grip, reach);
  const shoulder: ReturnType<typeof preparePickUpPostureShoulder> =
    preparePickUpPostureShoulder(context, side);
  if (context.entry.base.kind !== "standing")
    return refuseHumanMotion({
      kind: "reach",
      axis: "prop",
      value: context.entry.base.kind,
      feasible: { kind: "alternatives", values: ["standing"] },
      reason: `${context.subject}: the grip at ${grip.y.toFixed(3)} m is beyond the ${side} arm from a ${context.entry.base.kind} body, which a pick up does not lower`,
      fix: "stand and step closer first, or bring the prop within the arm's reach",
    }, context.entry.time, grip);
  // A grip level with or behind the reaching shoulder's frontal plane is
  // one a forward inclination only carries the shoulder away from, so the
  // trunk is directed toward it sideways, as the bend law aligns it with a
  // unilateral contact (`bendLowerLateralTilt`); a grip ahead keeps the
  // sagittal trajectory.
  const lateral: number =
    prepareHumanFrameLocal({ origin: entry.root, yaw: entry.yaw })(grip).z <=
    context.body.rest[
      side === "left"
        ? AutoMovieEngineBoneIndex.leftUpperArm
        : AutoMovieEngineBoneIndex.rightUpperArm
    ]!.z
      ? prepareBendLowerLateralTilt(context.body, side)(entry, grip)
      : 0;
  const fold: ReturnType<typeof prepareBendLowerFold> = prepareBendLowerFold(
    context.body,
  );
  const complete: ReturnType<typeof prepareBendLowerStance> =
    prepareBendLowerStance(context.body, context.entry);
  const upright: IAutoMovieMotionHumanPosture = complete(entry);
  // The lowerings are the law's candidates in its order, the automatic
  // strategy and then the squat, each checked as Algorithm 1 checks a base
  // (`chooseHumanTouchStance`): its arm reaches the grip
  // and its key keeps the trunk out of the thighs within the tangle
  // audit's skin, since the pick-up shows its key as solved. A squat
  // lowers the trunk on the knees and hips rather than folding the lumbar
  // spine onto the thighs (`bendLowerFold`; Kingma et al. 2010).
  function lowering(
    strategy: PickUpPostureLowering,
  ): IAutoMovieResult<IAutoMovieMotionHumanBendLower.ISolved, IAutoMovieMotionError, null> {
    const result: ReturnType<ReturnType<typeof prepareLowering>> =
      prepareLowering(
        context.body,
        side,
        strategy,
      )(upright, grip, reach, undefined, undefined, lateral);
    if (!result.success) return result;
    const candidate: IAutoMovieMotionHumanBendLower.ISolved = result.value;
    const folded: number = fold(upright, lateral, candidate);
    if (folded > AutoMovieEngineFilmTolerance.SELF)
      return refuseHumanMotion({
        kind: "reach",
        axis: "prop",
        value: folded,
        feasible: {
          kind: "range",
          minimum: null,
          maximum: AutoMovieEngineFilmTolerance.SELF,
          unit: "m",
        },
        reason: `the ${candidate.strategy} folds the trunk ${(folded * 1000).toFixed(1)} mm into the thighs`,
        fix: "step closer to the prop first",
      }, context.entry.time, grip);
    return result;
  }
  const selected: ReturnType<typeof lowering> =
    chooseHumanTouchStance<PickUpPostureLowering, IAutoMovieMotionHumanBendLower.ISolved>({
      candidates: ["auto", "squat"],
      reach: lowering,
    });
  if (!selected.success) {
    const distance: number = AutoMovieEngineVector3.length({
      ...AutoMovieEngineVector3.subtract(grip, shoulder(entry)),
      y: 0,
    });
    return { ...selected, errors: selected.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError =>
      error.kind !== "reach" ? error : refuseHumanMotion({
      kind: "reach",
      axis: "prop",
      value: grip.y,
      feasible: error.feasible,
      reason: `${context.subject}: no stoop or squat brings the ${side} hand to the grip at ${grip.y.toFixed(3)} m high, ${distance.toFixed(3)} m from the shoulder across the floor (${error.reason})`,
      fix: "step closer to the prop first",
      source: error,
    }, error.location?.filmTime ?? context.entry.time, error.location?.point ?? grip).errors[0]!),
    };
  }
  const solved: IAutoMovieMotionHumanBendLower.ISolved = selected.value;
  const prepare: ReturnType<typeof prepareBendLowerLower> = prepareBendLowerLower(
    context.body,
    solved.strategy,
  );
  const lower: IPickUpPostureStance["lower"] = (
    posture: IAutoMovieMotionHumanPosture,
    ratio: number,
  ): IAutoMovieMotionHumanPosture =>
    ratio === 0
      ? posture
      : prepare(
          complete(posture),
          solved.pitch * ratio,
          ratio,
          solved.lean * Math.sin((solved.pitch * ratio * Math.PI) / 180),
          lateral,
        );
  const at: IPickUpPostureStance["at"] = (ratio: number): IAutoMovieMotionHumanPosture =>
    ratio === 0 ? entry : lower(upright, ratio);
  return { ...selected, value: { posture: at(1), at, lower } };
}
