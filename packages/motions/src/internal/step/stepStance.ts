import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { UP } from "../reference-frames/UP";
import { ZERO } from "../reference-frames/ZERO";
import type { INeed } from "./INeed";
import { limbOf } from "./limbOf";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Chooses the base pose for a set of goals: the first candidate, in the order
 * given, whose stance brings every goal within reach.
 */
export function stepStance(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IStanceProps,
): IAutoMovieResult<IAutoMovieMotionHumanStep.IStance, IAutoMovieMotionError, null> {
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const rotation: IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(UP)(entry.yaw);
  const needs: INeed[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const goal of props.goals) {
    const carried: ReturnType<typeof limbOf> = limbOf(
      context,
      goal.effector,
      context.entry.holds,
    );
    warnings.push(...(carried.warnings ?? []));
    if (!carried.success) {
      errors.push(...carried.errors);
      continue;
    }
    const limb: IAutoMovieMotionHumanReach.Limb = carried.value;
    const reach: IAutoMovieResult<IAutoMovieMotionHumanReach.IMeasuredFrame, IAutoMovieMotionError, null> =
      AutoMovieMotionHumanReach.prepareMeasureFrame(context, {
        limb,
        side:
          limb === "leftArm" || limb === "leftLeg" ? "left" : "right",
        target: goal.target,
        effector: goal.effector,
        ...(goal.margin === undefined ? {} : { margin: goal.margin }),
      })(0);
    warnings.push(...(reach.warnings ?? []));
    if (!reach.success) {
      errors.push(...reach.errors);
      continue;
    }
    const { measured, frame }: IAutoMovieMotionHumanReach.IMeasuredFrame = reach.value;
    const point: IAutoMovieVector3 = frame.position;
    const dx: number = point.x - entry.root.x;
    const dz: number = point.z - entry.root.z;
    const length: number = Math.hypot(dx, dz);
    needs.push({
      step: measured.step,
      direction:
        length === 0
          ? ZERO
          : { x: dx / length, y: 0, z: dz / length },
    });
  }
  if (errors.length !== 0) return withContactWarnings({ success: false, value: null, errors }, { warnings });
  const longest: number = AutoMovieMotionHumanDefaults.number(context, {
    key: "step.length",
  }).value;
  const needsStep: boolean = needs.some(
    (need: INeed): boolean => need.step > 0,
  );
  for (const candidate of props.candidates) {
    if (!needsStep)
      return withContactWarnings({ success: true, value: { candidate, root: { position: entry.root, rotation } } }, { warnings });
    if (candidate === "stay") continue;
    const sum: IAutoMovieVector3 = needs.reduce(
      (total: IAutoMovieVector3, need: INeed): IAutoMovieVector3 =>
        AutoMovieEngineVector3.addScaled(total, need.direction, need.step),
      ZERO,
    );
    const norm: number = Math.hypot(sum.x, sum.z);
    if (norm === 0) continue;
    const along: IAutoMovieVector3 = {
      x: sum.x / norm,
      y: 0,
      z: sum.z / norm,
    };
    let distance: number = 0;
    let covered: boolean = true;
    for (const need of needs) {
      if (need.step === 0) continue;
      const cosine: number = AutoMovieEngineVector3.dot(along, need.direction);
      if (cosine <= 0) {
        covered = false;
        break;
      }
      distance = Math.max(distance, need.step / cosine);
    }
    if (covered && distance <= longest)
      return withContactWarnings({
        success: true,
        value: {
          candidate,
          root: {
            position: AutoMovieEngineVector3.addScaled(entry.root, along, distance),
            rotation,
          },
        },
      }, { warnings });
  }
  return withContactWarnings(humanValidationFailure(context, [{
    kind: "reach",
    axis: "goals",
    value: props.goals.length,
    reason: `no candidate of ${props.candidates.join(", ")} brings every goal within reach`,
    fix: "add a candidate, move the goals nearer, or plan a travel first",
  }], 0, entry.root), { warnings });
}
