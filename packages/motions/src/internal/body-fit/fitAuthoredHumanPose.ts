import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanFitGoals,
  IAutoMovieMotionHumanPose,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanVariation,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanVariation,
} from "../../authoring/AutoMovieMotionHumanVariation";
import {
  prepareResolveHumanPosture,
} from "../body-kinematics/prepareResolveHumanPosture";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { admitFitGeometry } from "./fit-authored-human-pose/admitFitGeometry";
import { fitTarget } from "./fit-authored-human-pose/fitTarget";
import { refuse } from "./fit-authored-human-pose/refuse";
import {
  prepareHumanBodyFitFit,
} from "./prepareHumanBodyFitFit";
import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Fit an authored pose against its supports and measured relations. */
export function fitAuthoredHumanPose(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanPose.IFit,
): IAutoMovieResult<IAutoMovieMotionHumanPose.IFitted, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  if (props.holds.length === 0)
    errors.push(toHumanMotionError({
      kind: "parameter",
      axis: "holds",
      value: 0,
      reason: "a fit needs a support to stand on",
      fix: "give at least one hold",
    }, context.offset));
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const targets: IAutoMovieMotionHumanBodyFitTypes.ITarget[] = [];
  for (const hold of props.holds) {
    const target: ReturnType<typeof fitTarget> = fitTarget(context, hold, props.hands);
    warnings.push(...(target.warnings ?? []));
    if (target.success) targets.push(target.value);
    else errors.push(...target.errors);
  }
  const seed: IAutoMovieMotionHumanPosture = props.seed ?? context.entry.posture;
  const resolve: ReturnType<typeof prepareResolveHumanPosture> = prepareResolveHumanPosture(body);
  const resolved: IAutoMoviePose = resolve(seed).pose;
  const angles: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const joint of resolved.joints)
    angles[joint.bone] = [
      joint.flexion ?? 0,
      joint.abduction ?? 0,
      joint.twist ?? 0,
    ];
  const posture: IAutoMovieMotionHumanPosture = {
    ...seed,
    joints: {
      ...angles,
      ...(props.hands?.left === undefined
        ? {}
        : HumanHandShape("left", props.hands.left)),
      ...(props.hands?.right === undefined
        ? {}
        : HumanHandShape("right", props.hands.right)),
    },
    limbs: {},
  };
  // The centre's frame on the floor: its origin and its heading.
  const centre: ReturnType<IHumanFrameReader["at"]> | undefined =
    props.centre === undefined
      ? undefined
      : prepareHumanFrame(context, props.centre.of)().at(0);
  warnings.push(...(centre?.warnings ?? []));
  if (centre?.success === false) errors.push(...centre.errors);
  const centreFrame: IAutoMovieRigidTransform | undefined = centre?.value ?? undefined;
  const ahead: IAutoMovieVector3 | undefined =
    centreFrame === undefined
      ? undefined
      : AutoMovieEngineVector3.normalize({
          ...AutoMovieEngineQuaternion.rotateVector(centreFrame.rotation, {
            x: 0,
            y: 0,
            z: 1,
          }),
          y: 0,
        });
  if (ahead !== undefined && AutoMovieEngineVector3.length(ahead) === 0)
    errors.push(toHumanMotionError({
      kind: "parameter",
      axis: "centre.of",
      value: props.centre?.of,
      reason: "the centre frame has no forward direction on the floor",
      fix: "choose a frame whose forward axis has a horizontal component",
    }, context.offset, centreFrame?.position));
  function solve(
    angles: readonly number[],
    behind: number | undefined,
  ): IAutoMovieMotionHumanBodyFitTypes.IResult {
    return fitting({
      posture,
      targets,
      angles: (props.angles ?? []).map(
        (
          angle: IAutoMovieMotionHumanPose.IFitAngle,
          i: number,
        ): IAutoMovieMotionHumanFitGoals.IAngle => ({
          points: angle.at,
          degrees: { type: "exact", value: angles[i]! },
        }),
      ),
      ...(centreFrame === undefined || ahead === undefined || behind === undefined
        ? {}
        : {
            centre: {
              point: AutoMovieEngineVector3.addScaled(
                centreFrame.position,
                ahead,
                -behind,
              ),
              axes: [{ type: "direction", direction: ahead }],
            },
          }),
    });
  }
  // The nominal values decide feasibility; the draws only move a feasible
  // fit, so a refusal never depends on the seed.
  function nominal(
    range: IAutoMovieMotionHumanVariation.IRange,
  ): IAutoMovieMotionHumanVariation.IQuantified {
    const { scatter: _scatter, ...still } = range;
    return AutoMovieMotionHumanVariation.quantity(context, { range: still });
  }
  const steady: IAutoMovieMotionHumanVariation.IQuantified[] = [
    ...(props.angles ?? []).map(
      (angle: IAutoMovieMotionHumanPose.IFitAngle): IAutoMovieMotionHumanVariation.IQuantified =>
        nominal(angle.degrees),
    ),
    ...(props.centre === undefined ? [] : [nominal(props.centre.behind)]),
  ];
  const count: number = props.angles?.length ?? 0;
  for (let index: number = 0; index < count; ++index) {
    const angle: number = steady[index]!.value;
    if (!(angle > 0 && angle < 180))
      errors.push(toHumanMotionError({
        kind: "parameter",
        axis: `angles[${index}].degrees`,
        value: angle,
        feasible: { kind: "range", minimum: 0, maximum: 180, open: "both", unit: "degrees" },
        reason: "an included-angle goal lies strictly between 0 and 180 degrees",
        fix: "give a measured angle within the open range",
      }, context.offset));
  }
  if (count !== 0) {
    const geometry: ReturnType<typeof admitFitGeometry> = admitFitGeometry(
      context,
      props.hands === undefined ? resolved : resolve(posture).pose,
      props.angles!,
    );
    warnings.push(...(geometry.warnings ?? []));
    if (!geometry.success) errors.push(...geometry.errors);
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  function values(
    quantities: readonly IAutoMovieMotionHumanVariation.IQuantified[],
  ): [number[], number | undefined] {
    return [
      quantities.slice(0, count).map(
        (q: IAutoMovieMotionHumanVariation.IQuantified): number => q.value,
      ),
      props.centre === undefined ? undefined : quantities[count]!.value,
    ];
  }
  const fitting: ReturnType<typeof prepareHumanBodyFitFit> = prepareHumanBodyFitFit({ body });
  const base: IAutoMovieMotionHumanBodyFitTypes.IResult = solve(
    ...values(steady),
  );
  if (!base.feasible)
    return withContactWarnings(refuse(props, base, context.offset), { warnings });
  const drawn: IAutoMovieMotionHumanVariation.IQuantified[] = [
    ...(props.angles ?? []).map(
      (angle: IAutoMovieMotionHumanPose.IFitAngle): IAutoMovieMotionHumanVariation.IQuantified =>
        AutoMovieMotionHumanVariation.quantity(context, { range: angle.degrees }),
    ),
    ...(props.centre === undefined
      ? []
      : [AutoMovieMotionHumanVariation.quantity(context, { range: props.centre.behind })]),
  ];
  const same: boolean = drawn.every(
    (q: IAutoMovieMotionHumanVariation.IQuantified, i: number): boolean =>
      q.value === steady[i]!.value,
  );
  const validDraw: boolean = drawn.slice(0, count).every(
    (q: IAutoMovieMotionHumanVariation.IQuantified): boolean => q.value > 0 && q.value < 180,
  );
  const varied: IAutoMovieMotionHumanBodyFitTypes.IResult | undefined = same || !validDraw
    ? undefined
    : solve(...values(drawn));
  const chosen: [IAutoMovieMotionHumanBodyFitTypes.IResult, IAutoMovieMotionHumanVariation.IQuantified[]] =
    varied !== undefined && varied.feasible ? [varied, drawn] : [base, steady];
  const value: IAutoMovieMotionHumanPose.IFitted = {
    posture: { ...chosen[0].posture, limbs: {} },
    uses: chosen[1].map(
      (q: IAutoMovieMotionHumanVariation.IQuantified): IAutoMovieMotionHumanVariation.IUse => q.use,
    ),
  };
  return withContactWarnings({ success: true, value }, { warnings });
}
