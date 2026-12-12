import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBend,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { prepareHumanBendTrunk } from "../bend-search/prepareHumanBendTrunk";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { observeHumanReach } from "../reach-placement/observeHumanReach";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareHumanReachTrajectoryArmResult } from "../reach-placement/prepareHumanReachTrajectoryArmResult";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { prepareHumanFrameLocal } from "../reference-frames/prepareHumanFrameLocal";
import { sided } from "./sided";

/**
 * The hand less strained by a goal: each hand's elbow placed where it strains
 * least for the goal's wrist (`AutoMovieMotionHumanBend.solve`), and the hand
 * of the lesser strain chosen. Where neither hand reaches, the one with the
 * larger slack (`prepareMeasure`); on an exact tie, the hand on the target's side of
 * the body's heading, and the performer's dominant hand for a target on its
 * midline.
 */
export function reachSide(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.ISide,
): IAutoMovieResult<AutoMovieHumanSide, IAutoMovieMotionError, AutoMovieHumanSide | null> {
  const time: number = props.time ?? 0;
  const posture: IAutoMovieMotionHumanPosture = context.entry.posture;
  const trunk: IAutoMovieMotionHumanBend.ITrunk = prepareHumanBendTrunk(
    context.body,
  )(posture);
  function goalOf(side: AutoMovieHumanSide): IAutoMovieMotionHumanEffectorGoal {
    const goal: IAutoMovieMotionHumanEffectorGoal = sided(props.goal, side);
    return side === "left" && props.leftTarget !== undefined
      ? { ...goal, target: props.leftTarget }
      : goal;
  }
  function strain(side: AutoMovieHumanSide): IAutoMovieResult<number, IAutoMovieMotionError, null> {
    const prepared: ReturnType<typeof prepareHumanReachTrajectoryArmResult> = prepareHumanReachTrajectoryArmResult(
      context,
      {
        side,
        goal: goalOf(side),
        shape: "relaxed",
        opening: time,
        contact: time,
        back: 0,
        uses: [],
        variations: [],
      },
    );
    if (!prepared.success) return prepared;
    const placed: IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> = observeHumanReach(prepared.value, posture, time);
    if (!placed.success) return withContactWarnings(placed, prepared);
    const goal: IAutoMovieHumanLimbGoal = placed.value;
    const moment: Pick<
      IAutoMovieMotionHumanBend.ISolve,
      "posture" | "trunk" | "point" | "rotation"
    > = {
      posture,
      trunk,
      point: goal.point,
      ...(goal.rotation === undefined ? {} : { rotation: goal.rotation }),
    };
    const fixed: Parameters<typeof AutoMovieMotionHumanBend.prepareSolve>[0] = { body: context.body, side };
    const solved: ReturnType<ReturnType<typeof AutoMovieMotionHumanBend.prepareSolve>> =
      AutoMovieMotionHumanBend.prepareSolve(fixed)(moment);
    if (!solved.success)
      return withContactWarnings({ success: true, value: Infinity }, prepared, placed, solved);
    const measured: IAutoMovieResult<number, IAutoMovieMotionError, null> = readHumanValidation(
      context, (): number => AutoMovieMotionHumanBend.prepareStrain(fixed)(
        moment, solved.value,
      ),
      time,
    );
    return withContactWarnings(!measured.success && measured.errors.every(({ kind }: IAutoMovieMotionError): boolean => kind === "reach")
      ? { success: true, value: Infinity }
      : measured, prepared, placed, solved);
  }
  const left: ReturnType<typeof strain> = strain("left");
  const right: ReturnType<typeof strain> = strain("right");
  const warnings: IAutoMovieMotionError[] = [...(left.warnings ?? []), ...(right.warnings ?? [])];
  if (!left.success && !right.success)
    return withContactWarnings({ success: false, value: null, errors: [...left.errors, ...right.errors] }, { warnings });
  if (!left.success) return withContactWarnings({ success: false, errors: left.errors, value: "right" }, { warnings });
  if (!right.success) return withContactWarnings({ success: false, errors: right.errors, value: "left" }, { warnings });
  if (left.value < right.value) return withContactWarnings({ success: true, value: "left" }, { warnings });
  if (right.value < left.value) return withContactWarnings({ success: true, value: "right" }, { warnings });
  if (left.value === Infinity) {
    const target: IAutoMovieMotionFrameTarget = props.goal.target;
    const leftSlack: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> =
      AutoMovieMotionHumanReach.prepareMeasure(context, {
        limb: "leftArm", side: "left", target: props.leftTarget ?? target,
      })(time);
    if (!leftSlack.success) return withContactWarnings(leftSlack, { warnings });
    warnings.push(...(leftSlack.warnings ?? []));
    const rightSlack: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> =
      AutoMovieMotionHumanReach.prepareMeasure(context, {
        limb: "rightArm", side: "right", target,
      })(time);
    if (!rightSlack.success) return withContactWarnings(rightSlack, { warnings });
    warnings.push(...(rightSlack.warnings ?? []));
    if (leftSlack.value.slack !== rightSlack.value.slack)
      return withContactWarnings({
        success: true, value: leftSlack.value.slack > rightSlack.value.slack ? "left" : "right",
      }, { warnings });
  }
  // Prefer the dominant hand on the midline (Bryden, Pryde and Roy 2000).
  const target: ReturnType<ReturnType<ReturnType<typeof prepareHumanFrame>>["at"]> =
    prepareHumanFrame(context, props.goal.target)().at(time);
  if (!target.success) return withContactWarnings(target, { warnings });
  const x: number = prepareHumanFrameLocal({
    origin: posture.root,
    yaw: posture.yaw,
  })(target.value.position).x;
  const value: AutoMovieHumanSide = x > 0
    ? "left"
    : x < 0
      ? "right"
      : AutoMovieMotionHumanDominance.hand(context);
  return withContactWarnings({ ...target, value }, { warnings });
}
