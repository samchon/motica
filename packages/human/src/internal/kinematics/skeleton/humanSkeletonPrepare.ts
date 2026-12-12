import { AutoMovieEngineSolidVector } from "@automovie/engine";
import type {
  AutoMovieHumanPoseProjectionEvaluator,
  IAutoMovieGeometryError,
  IAutoMovieHumanBindBone,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanFootSurface,
  IAutoMovieHumanJointCentres,
  IAutoMovieHumanNeckSurface,
  IAutoMovieHumanNeutral,
  IAutoMovieHumanParameters,
  IAutoMovieHumanPoseEvaluator,
  IAutoMovieHumanPoseProjection,
  IAutoMovieHumanPreparedKinematics,
  IAutoMovieHumanSkeleton,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodyAnatomyResolve } from "../../body-anatomy/body-anatomy/humanBodyAnatomyResolve";
import { humanBodyLawCalibrate } from "../../body-anatomy/body-law/humanBodyLawCalibrate";
import { humanBodyLawHeadInputs } from "../../body-anatomy/body-law/humanBodyLawHeadInputs";
import { humanFootSurfaceDerive } from "../../foot/foot-surface/humanFootSurfaceDerive";
import { humanBindingInputsRings } from "../../joint/binding-inputs/humanBindingInputsRings";
import { humanJointCentresDerive } from "../../joint/joint-centres/humanJointCentresDerive";
import { humanNeckSurfaceDerive } from "../../neck/neck-surface/humanNeckSurfaceDerive";
import { humanResultFailure } from "../../result/humanResultFailure";
import { HUMAN_NEUTRAL_LEVEL } from "../../rest-pose/neutral/HUMAN_NEUTRAL_LEVEL";
import { humanNeutralDerive } from "../../rest-pose/neutral/humanNeutralDerive";
import { humanPreparedKinematicsPrepare } from "../prepared-kinematics/humanPreparedKinematicsPrepare";

/**
 * Prepare a reusable pose evaluator for one fixed Human body. Uses the
 * supplied calibration or calibrates that body and returns metre placements.
 * Optional foot or neck surfaces are prepared only when requested. Full
 * snapshots copy mutable placements. Projected evaluation returns selected
 * bones and clamp records.
 */
export function humanSkeletonPrepare(
  params: IAutoMovieHumanParameters,
  options: IAutoMovieHumanSkeleton.IPrepareOptions = {},
): IAutoMovieResult<IAutoMovieHumanPoseEvaluator, IAutoMovieGeometryError, null> {
  const anatomy: ReturnType<typeof humanBodyAnatomyResolve> = humanBodyAnatomyResolve(params);
  const height: number = anatomy.stature;
  if (height <= 0)
    return humanResultFailure(
      "Human stickman requires a positive stature.",
      "stature",
      height,
      "a positive stature",
    );

  // The skeleton is derived from the same calibration the skin is lofted
  // from, the shape law's output for these parameters.
  const warnings: IAutoMovieGeometryError[] = [];
  let calibration: IAutoMovieHumanBodyCalibration;
  if (options.calibration === undefined) {
    const authored: ReturnType<typeof humanBodyLawCalibrate> = humanBodyLawCalibrate(params);
    if (!authored.success) return authored;
    if (authored.warnings !== undefined) warnings.push(...authored.warnings);
    calibration = authored.value.body;
  } else calibration = options.calibration;
  const mmScale: number = height / calibration.stature;
  const scale: number = mmScale / 1000;
  let footSurface: IAutoMovieHumanFootSurface.IOutput | undefined;
  if (options.footSurface) {
    const foot: ReturnType<typeof humanFootSurfaceDerive> = humanFootSurfaceDerive(calibration, scale);
    if (foot.warnings !== undefined) warnings.push(...foot.warnings);
    if (!foot.success) return { ...foot, warnings };
    footSurface = foot.value;
  }
  let neckSurface: IAutoMovieHumanNeckSurface.IOutput | undefined;
  if (options.neckSurface) {
    const neck: ReturnType<typeof humanNeckSurfaceDerive> = humanNeckSurfaceDerive(
      calibration,
      scale,
      anatomy.neckCircumference,
      humanBodyLawHeadInputs(params).neckLength,
    );
    if (neck.warnings !== undefined) warnings.push(...neck.warnings);
    if (!neck.success) return { ...neck, warnings };
    neckSurface = neck.value;
  }

  const centres: ReturnType<typeof humanJointCentresDerive> = humanJointCentresDerive(calibration);
  if (centres.warnings !== undefined) warnings.push(...centres.warnings);
  if (!centres.success) return { ...centres, warnings };
  const bind: IAutoMovieHumanJointCentres.IJoint[] = centres.value;
  const rings: ReturnType<typeof humanBindingInputsRings> = humanBindingInputsRings(calibration, HUMAN_NEUTRAL_LEVEL);
  if (rings.warnings !== undefined) warnings.push(...rings.warnings);
  if (!rings.success) return { ...rings, warnings };
  const neutral: IAutoMovieHumanNeutral.IOutput = humanNeutralDerive(rings.value, bind);
  const joints: IAutoMovieHumanJointCentres.IJoint[] = neutral.joints;
  const kinematics: IAutoMovieHumanPreparedKinematics.IPrepared =
    humanPreparedKinematicsPrepare(joints, neutral, scale, mmScale);
  const rest: IAutoMovieHumanBindBone[] = bind.map(
    (joint: IAutoMovieHumanJointCentres.IJoint): IAutoMovieHumanBindBone => ({
      bone: joint.bone,
      parent: joint.parent,
      position: AutoMovieEngineSolidVector.scale(joint.position, scale),
      tip: joint.tip === null
        ? null
        : AutoMovieEngineSolidVector.scale(joint.tip, scale),
      radius: joint.radius * scale,
    }),
  );

  const evaluate: IAutoMovieHumanPoseEvaluator = (
    input: NonNullable<IAutoMovieHumanParameters["pose"]> = {},
    clamp: boolean = true,
  ): IAutoMovieHumanSkeleton.IOutput => {
    const output: IAutoMovieHumanPoseProjection = kinematics.evaluate(
      input,
      clamp,
    );
    return {
      bones: rest.map(
        (bone: IAutoMovieHumanBindBone): IAutoMovieHumanBindBone => ({
          ...bone,
          position: [...bone.position],
          tip: bone.tip === null ? null : [...bone.tip],
        }),
      ),
      posed: output.posed,
      clamped: output.clamped,
      ...(neckSurface === undefined
        ? {}
        : { neckSurface: structuredClone(neckSurface) }),
      ...(footSurface === undefined ? {} : { footSurface }),
    };
  };
  evaluate.project = (
    names: readonly string[],
  ): AutoMovieHumanPoseProjectionEvaluator => {
    const selection: IAutoMovieHumanPreparedKinematics.ISelection =
      kinematics.select(names);
    return (
      input: NonNullable<IAutoMovieHumanParameters["pose"]> = {},
      clamp: boolean = true,
    ): IAutoMovieHumanPoseProjection =>
      kinematics.evaluate(input, clamp, selection);
  };
  return { success: true, value: evaluate, warnings };
}
