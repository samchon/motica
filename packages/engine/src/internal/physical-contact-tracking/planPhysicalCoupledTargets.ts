import type {
  IAutoMoviePhysicalContactBinding,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalPointBound,
  IAutoMoviePhysicalProfile,
  IAutoMoviePoses,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IPhysicalContactPoseReference } from "../physical-contact-targets/IPhysicalContactPoseReference";
import type { IPhysicalContactTargetRowsPrepared } from "../physical-contact-targets/IPhysicalContactTargetRowsPrepared";
import { prepareLinearizePhysicalTargetRows } from "../physical-joint-targets/prepareLinearizePhysicalTargetRows";
import { PHYSICAL_COUPLED_RELATIONSHIP_LIMIT } from "../physical-simulation/PHYSICAL_COUPLED_RELATIONSHIP_LIMIT";
import { PHYSICAL_TARGET_LIMITS } from "../physical-simulation/PHYSICAL_TARGET_LIMITS";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { IPlanPhysicalCoupledTargetsInput } from "./IPlanPhysicalCoupledTargetsInput";
import type { IPlanPhysicalCoupledTargetsPreparedBody } from "./IPlanPhysicalCoupledTargetsPreparedBody";
import type { IPlanPhysicalCoupledTargetsResult } from "./IPlanPhysicalCoupledTargetsResult";
import type { IPhysicalTargetForestResult } from "./IPhysicalTargetForestResult";
import type { PlanPhysicalCoupledTargetsMember } from "./PlanPhysicalCoupledTargetsMember";
import type { PlanPhysicalCoupledTargetsPlan } from "./PlanPhysicalCoupledTargetsPlan";
import type { PlanPhysicalCoupledTargetsPreparedMember } from "./PlanPhysicalCoupledTargetsPreparedMember";
import type { PlanPhysicalCoupledTargetsReport } from "./PlanPhysicalCoupledTargetsReport";
import type { PlanPhysicalCoupledTargetsRows } from "./PlanPhysicalCoupledTargetsRows";
import type { PlanPhysicalCoupledTargetsWitness } from "./PlanPhysicalCoupledTargetsWitness";
import { freePlanPhysicalCoupledTargetsCoordinates } from "./freePlanPhysicalCoupledTargetsCoordinates";
import { hasPlanPhysicalCoupledTargetsPose } from "./hasPlanPhysicalCoupledTargetsPose";
import { localPlanPhysicalCoupledTargetsView } from "./localPlanPhysicalCoupledTargetsView";
import { physicalCoupledTargetDependencies } from "./physicalCoupledTargetDependencies";
import { prepareSolvePhysicalTargetForest } from "./prepareSolvePhysicalTargetForest";
import { qualifyPlanPhysicalCoupledTargets } from "./qualifyPlanPhysicalCoupledTargets";

/**
 * Fit one group.
 */
export function planPhysicalCoupledTargets(
  input: IPlanPhysicalCoupledTargetsInput,
  repeated: boolean,
  profiles: Readonly<Record<string, IAutoMoviePhysicalProfile>>,
  bodies: readonly IPlanPhysicalCoupledTargetsPreparedBody[],
): IPlanPhysicalCoupledTargetsResult {
  const members: PlanPhysicalCoupledTargetsMember[] = [...input.members].sort(
    (a: PlanPhysicalCoupledTargetsMember, b: PlanPhysicalCoupledTargetsMember): number =>
      compareCodeUnits(a.body, b.body),
  );
  const participating: string[] = members.map(
    (member: PlanPhysicalCoupledTargetsMember): string => member.body,
  );
  if (
    members.length < 2 ||
    participating.some(
      (body, index) => participating.indexOf(body) !== index,
    ) ||
    repeated
  )
    return {
      kind: "refused",
      reason: "membership",
      detail:
        "A coupled fit requires at least two distinct admitted scene bodies.",
    };

  const plans: PlanPhysicalCoupledTargetsPreparedMember[] = [];
  let relationships: number = 0;
  for (const member of members) {
    const preparedBody = bodies.find(({ body }) => body.id === member.body);
    if (
      preparedBody === undefined ||
      (preparedBody.body.mode.kind !== "kinematic" && member.target.strength === 0)
    )
      return {
        kind: "refused",
        reason: "membership",
        detail: member.body + ": expected an active scene target.",
      };
    const { body } = preparedBody;
    if (
      !body.profile.segments.every(
        (segment: IAutoMoviePhysicalProfile["segments"][number]): boolean =>
          hasPlanPhysicalCoupledTargetsPose(input.actual, body.id, segment.bone) &&
          Object.hasOwn(member.target.segments, segment.bone),
      )
    )
      return {
        kind: "refused",
        reason: "poses",
        detail: member.body + ": expected complete authored and actual poses.",
      };
    const admission = preparedBody.admit(member.target.bindings, member.target.pointBounds);
    if (!admission.success)
      return {
        kind: "refused",
        reason: "bindings",
        detail: admission.errors.map((error) => error.reason).join("; "),
      };
    const bindings: IAutoMoviePhysicalContactBinding[] = [
      ...(member.target.bindings ?? []),
    ].sort(
      (
        a: IAutoMoviePhysicalContactBinding,
        b: IAutoMoviePhysicalContactBinding,
      ): number => compareCodeUnits(a.id, b.id),
    );
    const points: IAutoMoviePhysicalPointBound[] = [
      ...(member.target.pointBounds ?? []),
    ].sort(
      (
        a: IAutoMoviePhysicalPointBound,
        b: IAutoMoviePhysicalPointBound,
      ): number => compareCodeUnits(a.id, b.id),
    );
    relationships += bindings.length + points.length;
    if (relationships > PHYSICAL_COUPLED_RELATIONSHIP_LIMIT)
      return {
        kind: "refused",
        reason: "budget",
        detail: "Coupled relationship budget exceeded.",
      };
    if (
      bindings.some(
        (binding: IAutoMoviePhysicalContactBinding): boolean =>
          binding.weight > 0 &&
          !hasPlanPhysicalCoupledTargetsPose(input.actual, binding.target.body, binding.target.bone),
      ) ||
      points.some(
        (bound: IAutoMoviePhysicalPointBound): boolean =>
          !hasPlanPhysicalCoupledTargetsPose(input.actual, bound.reference.body, bound.reference.bone),
      )
    )
      return {
        kind: "refused",
        reason: "poses",
        detail:
          member.body + ": a relationship reference lacks a simultaneous pose.",
      };
    const own: PlanPhysicalCoupledTargetsPlan = {
      body: body.id,
      profiles,
      targets: member.target.segments,
      actual: input.actual,
      bindings,
      pointBounds: points,
      selfAvoidance: body.selfAvoidance,
      supports: member.supports,
      geometry: input.geometry,
      floor: input.floor,
    };
    plans.push({
      body: body.id,
      profile: body.profile,
      plan: own,
      seed: preparedBody.seed,
      bones: preparedBody.bonesOf(own),
      rowsOf: preparedBody.rowsOf,
    });
  }
  if (!physicalCoupledTargetDependencies(plans))
    return {
      kind: "refused",
      reason: "dependency",
      detail:
        "Each member must reach and be reached by another adjustable binding receiver.",
    };

  const bones: string[] = plans.flatMap(
    (member: PlanPhysicalCoupledTargetsPreparedMember): string[] =>
      member.bones.map((bone: string): string =>
        qualifyPlanPhysicalCoupledTargets(member.body, bone),
      ),
  );
  const joints: IAutoMoviePhysicalJoint[] = plans.flatMap(
    (member: PlanPhysicalCoupledTargetsPreparedMember): IAutoMoviePhysicalJoint[] =>
      member.profile.joints.map(
        (joint: IAutoMoviePhysicalJoint): IAutoMoviePhysicalJoint => ({
          ...joint,
          id: qualifyPlanPhysicalCoupledTargets(member.body, joint.id),
          parent: qualifyPlanPhysicalCoupledTargets(member.body, joint.parent),
          child: qualifyPlanPhysicalCoupledTargets(member.body, joint.child),
        }),
      ),
  );

  const coordinates: number = joints.reduce(
    (sum: number, joint: IAutoMoviePhysicalJoint): number =>
      sum + (bones.includes(joint.child) ? freePlanPhysicalCoupledTargetsCoordinates(joint) : 0),
    0,
  );
  if (coordinates > PHYSICAL_TARGET_LIMITS.coordinates)
    return {
      kind: "refused",
      reason: "budget",
      detail: "Coupled target coordinate budget exceeded.",
    };

  const initial: Record<string, IAutoMovieRigidTransform> = {};
  const localReaders: ReturnType<typeof localPlanPhysicalCoupledTargetsView>[] = [];
  const prepared: IPhysicalContactTargetRowsPrepared[] = [];
  let scalarRows: number = 0;
  try {
    for (const member of plans) {
      const seeded = member.seed(member.plan);
      if (!seeded.success)
        return { kind: "refused", reason: "poses",
          detail: seeded.errors.map((error) => error.reason).join("; ") };
      const seed: IAutoMoviePoses = seeded.value;
      localReaders.push(
        localPlanPhysicalCoupledTargetsView(member.body, Object.keys(seed)),
      );
      for (const [bone, pose] of Object.entries(seed))
        initial[qualifyPlanPhysicalCoupledTargets(member.body, bone)] = pose;
    }
    for (const [index, member] of plans.entries()) {
      const rows: ReturnType<IPlanPhysicalCoupledTargetsPreparedBody["rowsOf"]> =
        member.rowsOf(member.plan, () => ({ success: true, value: initial }), {
          key: (bone: string): string =>
            qualifyPlanPhysicalCoupledTargets(member.body, bone),
          local: localReaders[index]!,
          resolve,
        });
      if (!rows.success)
        return { kind: "refused", reason: "geometry",
          detail: rows.errors.map((error) => error.reason).join("; ") };
      scalarRows += rows.value.coupledScalarRows;
      if (scalarRows > PHYSICAL_TARGET_LIMITS.rows)
        return {
          kind: "refused",
          reason: "budget",
          detail: "Coupled target residual row budget exceeded.",
        };
      prepared.push(rows.value);
    }
  } catch (error: unknown) {
    if (!(error instanceof Error)) throw error;
    return { kind: "refused", reason: "geometry", detail: error.message };
  }

  const rows: PlanPhysicalCoupledTargetsRows[] = prepared.flatMap(
    (body: (typeof prepared)[number]): PlanPhysicalCoupledTargetsRows[] => body.rows,
  );
  const tolerance: number = Math.min(
    ...prepared.map(
      (member: (typeof prepared)[number]): number => member.tolerance,
    ),
  );
  const iterations: number = Math.max(
    ...prepared.map(
      (member: (typeof prepared)[number]): number => member.iterations,
    ),
  );
  let fit: ReturnType<ReturnType<typeof prepareSolvePhysicalTargetForest>>;
  try {
    fit = prepareSolvePhysicalTargetForest({
      segments: Object.keys(initial).map((bone) => ({ bone })),
      joints,
      bones,
    })({
      targets: initial,
      tolerance,
      iterations,
      measure: (poses: IAutoMoviePoses): number[] =>
        rows.flatMap((row: PlanPhysicalCoupledTargetsRows): number[] => row.measure(poses)),
      linearize: prepareLinearizePhysicalTargetRows(rows),
    });
  } catch (error: unknown) {
    if (!(error instanceof Error)) throw error;
    return { kind: "refused", reason: "geometry", detail: error.message };
  }
  if (!fit.success)
    return {
      kind: "refused", reason: "geometry",
      detail: fit.errors.map((error) => error.reason).join("; "),
      ...(fit.value === null ? {} : { attempt: measured(fit.value) }),
    };
  const solved = fit.value;
  const report = measured(solved);
  if (solved.residual > tolerance)
    return {
      ...report,
      kind: "unconverged",
      reason: solved.iterations === iterations ? "iteration-budget" : "stalled",
    };
  const targets: Record<string, IAutoMoviePoses> = Object.create(null);
  for (const [index, member] of plans.entries())
    targets[member.body] = localReaders[index]!(solved.targets);
  return { ...report, kind: "converged", targets };

  function measured(solved: IPhysicalTargetForestResult): PlanPhysicalCoupledTargetsReport {
    return {
    tolerance,
    iterations: solved.iterations,
    residual: solved.residual,
    witnesses: prepared.flatMap(
      (member: (typeof prepared)[number], index: number): PlanPhysicalCoupledTargetsWitness[] => [
        ...member.bindings.map(
          (binding: (typeof member.bindings)[number]): PlanPhysicalCoupledTargetsWitness => ({
            body: plans[index]!.body,
            id: binding.id,
            kind: "binding",
            components: binding.rows.measure(solved.targets),
          }),
        ),
        ...member.points.map(
          (point: (typeof member.points)[number]): PlanPhysicalCoupledTargetsWitness => ({
            body: plans[index]!.body,
            id: point.id,
            kind: "point",
            components: point.rows.measure(solved.targets),
          }),
        ),
      ],
    ),
    };
  }

  /**
   * Outside bodies retain their original actual placements for the full fit.
   */
  function resolve(body: string, bone: string): IPhysicalContactPoseReference {
    if (!participating.includes(body))
      return {
        read: (): IAutoMovieRigidTransform => input.actual[body]![bone]!,
      };
    const key: string = qualifyPlanPhysicalCoupledTargets(body, bone);
    return {
      key,
      read: (poses: IAutoMoviePoses): IAutoMovieRigidTransform => poses[key]!,
    };
  }
}
