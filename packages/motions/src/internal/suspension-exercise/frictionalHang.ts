import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { readHumanActionPlan } from "../action-preparation/readHumanActionPlan";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { UP } from "../reference-frames/UP";
import type { IHangRubbing } from "./IHangRubbing";
import { hangFrictionBone } from "./hangFrictionBone";
import { hangHoldPart } from "./hangHoldPart";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * A hang plan checked against its holds' friction cones: every window of a
 * hold that states a friction, while it bears before any grip takes the body,
 * is read at its middle, and the line from the effector to the hips there must
 * lean off the hold's outward normal by no more than `atan(friction)`.
 * Parameter context: The act's context.
 * Parameter props: The hang.
 * Parameter plan: The planned hang.
 * Returns: The plan or the holds outside their friction cones.
 */
export function frictionalHang(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IHang<string>,
  plan: IAutoMovieMotionHumanActionPlan,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, null> {
  const rubbing: readonly IHangRubbing[] = props.stances.flatMap(
    (
      stance: IAutoMovieMotionHumanBase.IHangStance<string>,
      i: number,
    ): IHangRubbing[] =>
      stance.holds.flatMap(
        (hold: IAutoMovieMotionHumanBase.IHold, j: number): IHangRubbing[] =>
          hold.friction === undefined
            ? []
            : [
                {
                  time: props.phases.time(stance.time),
                  part: hangHoldPart(hold.effector),
                  bone: hangFrictionBone(hold.effector),
                  friction: hold.friction,
                  frame: AutoMovieMotionHumanFrame.prepareAt(context, {
                    target: hold.target,
                  }),
                  axis: `stances[${i}].holds[${j}].friction`,
                },
              ],
      ),
  );
  function place(warnings: readonly IAutoMovieMotionError[]): ReturnType<typeof frictionalHang> {
    const placed: ReturnType<typeof readHumanActionPlan> = readHumanActionPlan(plan, context);
    const all: readonly IAutoMovieMotionError[] = [...warnings, ...(placed.warnings ?? [])];
    const findings: Pick<typeof placed, "warnings"> = all.length === 0 ? {} : { warnings: all };
    return placed.success ? { ...placed, ...findings } : { ...placed, ...findings, value: null };
  }
  if (rubbing.length === 0) return place([]);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(context.body);
  const posed: ReturnType<typeof preparePoseBones> = preparePoseBones(
    context.body,
  );
  // Once a grip holds the body, the line to the hips is no longer the bearing
  // effector's force.
  const gripped: number = plan.contacts.reduce(
    (least: number, window: IAutoMovieMotionHumanContactWindow): number =>
      window.kind === "grip" ? Math.min(least, window.start) : least,
    1,
  );
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const window of plan.contacts) {
    if (window.kind === "grip" || window.start >= gripped) continue;
    const middle: number =
      ((window.start + Math.min(window.end, gripped)) / 2) * plan.end;
    // The rubbing hold this window bears: its part's, stanced nearest.
    const own: IHangRubbing | undefined = rubbing.reduce(
      (
        nearest: IHangRubbing | undefined,
        next: IHangRubbing,
      ): IHangRubbing | undefined =>
        next.part === window.part &&
        (nearest === undefined ||
          Math.abs(next.time - middle) < Math.abs(nearest.time - middle))
          ? next
          : nearest,
      undefined,
    );
    // A seat bears the pelvis itself: no limb leans off its normal.
    if (own === undefined || own.bone === undefined) continue;
    const frame: ReturnType<IHangRubbing["frame"]> = own.frame(middle);
    warnings.push(...(frame.warnings ?? []));
    if (!frame.success) {
      errors.push(...frame.errors);
      continue;
    }
    const bones: IAutoMovieResolvedBones = posed(
      resolve(plan.posture(middle)).pose,
    );
    const line: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      bones[AutoMovieEngineBoneIndex.hips]!.worldPosition,
      bones[own.bone]!.worldPosition,
    );
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      frame.value.rotation,
      UP,
    );
    const along: number = AutoMovieEngineVector3.dot(line, normal);
    const across: number = AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(
        line,
        AutoMovieEngineVector3.scale(normal, along),
      ),
    );
    const lean: number = (Math.atan2(across, along) * 180) / Math.PI;
    if (along <= 0 || across / along > own.friction)
      errors.push(toHumanMotionError({
        kind: "base",
        axis: own.axis,
        value: own.friction,
        feasible: {
          kind: "range",
          minimum: across / Math.max(along, Number.MIN_VALUE),
          maximum: null,
          unit: "",
        },
        reason: `the ${window.part} leans ${lean.toFixed(1)} degrees off its hold's normal, outside its friction cone of ${((Math.atan(own.friction) * 180) / Math.PI).toFixed(1)} degrees`,
        fix: "set the hold nearer under the hips, or bear on a rougher surface",
      }, context.offset + middle, frame.value.position));
  }
  const notices: Pick<ReturnType<typeof frictionalHang>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? place(warnings)
    : { success: false, value: null, errors, ...notices };
}
