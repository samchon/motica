import type { IAutoMoviePhysicalCoupledTargetError, IAutoMoviePhysicalCoupledTargetFit, IAutoMovieResult } from "@automovie/interface";
import type { IAutoMovieEnginePhysicalBinding } from "../../physics/IAutoMovieEnginePhysicalBinding";
import { reportPhysicalCoupledTargetError } from "../physical-coupled-targets-error/reportPhysicalCoupledTargetError";
import { preparePhysicalContactTargetBones } from "../physical-contact-targets/preparePhysicalContactTargetBones";
import { PHYSICAL_COUPLED_RELATIONSHIP_LIMIT } from "../physical-simulation/PHYSICAL_COUPLED_RELATIONSHIP_LIMIT";
import { PHYSICAL_TARGET_LIMITS } from "../physical-simulation/PHYSICAL_TARGET_LIMITS";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { PhysicalCoupledTargetScheduleBody } from "./PhysicalCoupledTargetScheduleBody";
import type { PhysicalCoupledTargetScheduleTarget } from "./PhysicalCoupledTargetScheduleTarget";
import { physicalCoupledTargetDependencies } from "./physicalCoupledTargetDependencies";
import { unsupportedPhysicalCoupledTargetScheduleMember } from "./unsupportedPhysicalCoupledTargetScheduleMember";

/**
 * Establish the group's fixed identities and count its movable coordinates.
 */
export function admitPhysicalCoupledTargetScheduleGroup(
  step: number,
  group: string,
  bodies: PhysicalCoupledTargetScheduleBody[],
  filmTime: number,
): IAutoMovieResult<IAutoMovieEnginePhysicalBinding.ICoupledTargetGroup, IAutoMoviePhysicalCoupledTargetError, null> {
  bodies.sort(
    (a: PhysicalCoupledTargetScheduleBody, b: PhysicalCoupledTargetScheduleBody): number =>
      compareCodeUnits(a.id, b.id),
  );
  const result: IAutoMovieEnginePhysicalBinding.ICoupledTargetGroup = {
    step,
    group,
    bodies,
    members: bodies.map(
      (body: PhysicalCoupledTargetScheduleBody): string => body.id,
    ),
  };
  if (bodies.length < 2 ||
    result.members.some(
      (member: string, index: number): boolean =>
        result.members.indexOf(member) !== index,
    ))
    return refuse("membership", "A coupled fit requires at least two distinct active bodies.");

  const members: Parameters<typeof physicalCoupledTargetDependencies>[0][number][] = [];
  for (const body of bodies) {
    const target: PhysicalCoupledTargetScheduleTarget = body.targets[step]!;
    const refusal: string | undefined = unsupportedPhysicalCoupledTargetScheduleMember(body, target);
    if (refusal !== undefined) return refuse("membership", body.id + ": " + refusal);
    const bindings: PhysicalCoupledTargetScheduleTarget["bindings"] = target.bindings ?? [];
    members.push({
      body: body.id,
      profile: body.profile,
      bones: preparePhysicalContactTargetBones(body.profile, body.selfAvoidance)({
        bindings,
        pointBounds: target.pointBounds,
      }),
      plan: { bindings },
    });
  }
  let relationships: number = 0;
  let coordinates: number = 0;
  for (const [index, body] of bodies.entries()) {
    const target: PhysicalCoupledTargetScheduleTarget = body.targets[step]!;
    const { bones } = members[index]!;
    relationships +=
      (target.bindings?.length ?? 0) + (target.pointBounds?.length ?? 0);
    for (const joint of body.profile.joints)
      if (bones.includes(joint.child))
        for (const axis of joint.axes)
          if (axis.maximum > axis.minimum) coordinates++;
  }
  if (
    relationships > PHYSICAL_COUPLED_RELATIONSHIP_LIMIT ||
    coordinates > PHYSICAL_TARGET_LIMITS.coordinates
  )
    return refuse("budget", "The coupled relationship or coordinate budget was exceeded.");
  if (!physicalCoupledTargetDependencies(members))
    return refuse("dependency", "The group lacks reciprocal adjustable binding receivers.");
  return { success: true, value: result };

  function refuse(
    reason: IAutoMoviePhysicalCoupledTargetFit.IRefused["reason"],
    detail: string,
  ): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalCoupledTargetError> {
    return {
      success: false,
      value: null,
      errors: [reportPhysicalCoupledTargetError({ step, group, members: result.members, kind: "refused", reason, detail }, filmTime)],
    };
  }
}
