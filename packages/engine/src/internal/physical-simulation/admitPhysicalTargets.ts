import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { preparePhysicalContactBindingAdmission } from "../physical-contact-targets/preparePhysicalContactBindingAdmission";
import { PHYSICAL_SIMULATION_ADMITTED } from "./PHYSICAL_SIMULATION_ADMITTED";
import { preparePhysicalFloorShapes } from "./preparePhysicalFloorShapes";
import { refusePhysicalFloorEscape } from "./refusePhysicalFloorEscape";
import { refusePhysicalSimulation } from "./refusePhysicalSimulation";

/**
 * Admit every sampled ownership, effort and world pose before target fitting or
 * native allocation.
 */
export function admitPhysicalTargets(
  input: IAutoMoviePhysicalSimulationInput.IInput,
  body: IAutoMoviePhysicalSimulationInput.IBody,
  admission?: ReturnType<typeof preparePhysicalContactBindingAdmission>,
): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
  const bones: ReadonlySet<string> = new Set(
    body.profile.segments.map(
      (segment: IAutoMoviePhysicalSegment): string => segment.bone,
    ),
  );
  const joints: ReadonlySet<string> = new Set(
    body.profile.joints.map(
      (joint: IAutoMoviePhysicalJoint): string => joint.id,
    ),
  );
  const supports: ReadonlySet<string> = new Set((
    body.supportTracking?.pattern.limbs ?? []
  ).map((limb): string => limb.bone));
  const recoveries: ReadonlySet<string> = new Set((
    body.balance?.pattern.limbs ?? []
  ).map((limb): string => limb.bone));
  const placement = body.profile.segments.map((segment) => ({
    bone: segment.bone,
    shapes: preparePhysicalFloorShapes(segment.shapes, input.floorBounds),
  }));
  if (body.targets.length === 0) return PHYSICAL_SIMULATION_ADMITTED;
  const admitRelationships = (
    admission ?? preparePhysicalContactBindingAdmission(input.bodies)
  ).forBody(body);
  function strengths(
    values: Record<string, number>,
    names: ReadonlySet<string>,
  ): boolean {
    return Object.entries(values).every(
      ([name, value]): boolean =>
        names.has(name) && value >= 0 && value <= 1,
    );
  }
  for (const [step, target] of body.targets.entries()) {
    if (target.strength < 0 || target.strength > 1)
      return invalid(step, "strength", target.strength, "strength in [0,1]");
    if (Object.keys(target.segments).length !== body.profile.segments.length)
      return invalid(step, "segments", Object.keys(target.segments), "one pose for each of the profile's segments");
    if (target.dynamicSegments !== undefined) {
      const selected: ReadonlySet<string> = new Set(target.dynamicSegments);
      if (
        selected.size !== target.dynamicSegments.length ||
        target.dynamicSegments.some((bone): boolean => !bones.has(bone)) ||
        body.profile.joints.some(
          (joint): boolean => selected.has(joint.parent) && !selected.has(joint.child),
        )
      )
        return invalid(step, "dynamicSegments", target.dynamicSegments,
          "a supported dynamic subtree with every selected parent's descendants");
    }
    const relationships = admitRelationships(target.bindings, target.pointBounds);
    if (!relationships.success)
      return {
        ...relationships,
        errors: relationships.errors.map((error): IAutoMoviePhysicalSimulationError => ({
          ...error,
          path: targetPath(step) + error.path.slice("$input".length),
          location: { subject: body.id, filmTime: step / input.rate },
        })),
      };
    if (
      target.jointStrength !== undefined &&
      !strengths(target.jointStrength, joints)
    )
      return invalid(step, "jointStrength", target.jointStrength, "declared joint names with strength in [0,1]");
    if (
      target.releasedJointStrength !== undefined &&
      (!body.releaseOnContact ||
        !strengths(target.releasedJointStrength, joints))
    )
      return invalid(step, "releasedJointStrength", target.releasedJointStrength,
        "a release policy and declared joint names with strength in [0,1]");
    if (
      target.supportStrength !== undefined &&
      !strengths(target.supportStrength, supports)
    )
      return invalid(step, "supportStrength", target.supportStrength,
        "declared support carriers with strength in [0,1]");
    if (
      target.unavailableSupports !== undefined &&
      (new Set(target.unavailableSupports).size !== target.unavailableSupports.length ||
        target.unavailableSupports.some(
          (bone: string): boolean => !recoveries.has(bone),
        ))
    )
      return invalid(step, "unavailableSupports", target.unavailableSupports,
        "distinct endpoints named in the authored recovery pattern");
    for (const segment of placement) {
      const pose: IAutoMovieRigidTransform | undefined =
        Object.hasOwn(target.segments, segment.bone)
          ? target.segments[segment.bone]
          : undefined;
      if (
        pose === undefined ||
        Math.abs(
          Math.hypot(
            pose.rotation.x,
            pose.rotation.y,
            pose.rotation.z,
            pose.rotation.w,
          ) - 1,
        ) > 1e-6
      )
        return invalid(step, `segments[${JSON.stringify(segment.bone)}]`, pose,
          "a present segment pose with a unit quaternion");
      for (const shape of segment.shapes) {
        const bounds = shape.escape(pose);
        if (bounds !== null)
          return refusePhysicalFloorEscape(input.floorBounds, bounds,
            body.id, segment.bone, shape.id, step / input.rate);
      }
    }
  }
  return PHYSICAL_SIMULATION_ADMITTED;

  function targetPath(step: number): string {
    return `$input.bodies[${JSON.stringify(body.id)}].targets[${step}]`;
  }

  function invalid(
    step: number,
    field: string,
    value: unknown,
    expected: string,
  ): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
    return refusePhysicalSimulation({
      kind: "target", path: `${targetPath(step)}.${field}`, value, expected,
      reason: `The ${field} target cannot be applied to ${body.id}.`,
      fix: `Author ${expected} at this output step.`,
      location: { subject: body.id, filmTime: step / input.rate },
    });
  }
}
