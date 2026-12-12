import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { readQuadrupedJoints } from "../quadruped-anatomy/readQuadrupedJoints";
import { calledQuadrupedChange } from "../quadruped-gait/calledQuadrupedChange";
import { prepareCollectedQuadrupedSpeed } from "../quadruped-gait/prepareCollectedQuadrupedSpeed";
import { rangeQuadrupedGaitArchetype } from "../quadruped-gait/rangeQuadrupedGaitArchetype";
import { readTimingQuadrupedGaitArchetype } from "../quadruped-gait/readTimingQuadrupedGaitArchetype";
import type { IQuadrupedRideAdmissionDomain } from "./IQuadrupedRideAdmissionDomain";
import { legIndexQuadrupedRideAdmission } from "./legIndexQuadrupedRideAdmission";

/**
 * Refuse a requested gait or speed that no declared table row covers.
 * @param species The ride's species and selected table.
 * @param trajectory The authored trajectory.
 * @param plan Its admitted plan.
 * @param gait The ride's fixed gait, if any.
 * @param tempo The animal's timing-spread coordinate.
 * @param withers The animal's withers height, metres.
 * @param rig The limb chains, whose hip height sets the change points.
 * @param dimensions The animal's dimensions, for mass-scaled change points.
 * @returns Findings for unavailable gaits, speeds outside the declared
 * domains, or footing that prevents a hoof from lifting.
 */
export function admitQuadrupedRideAdmission(
  species: AutoMovieArchetypeQuadruped.ISpecies,
  trajectory: AutoMovieArchetypeQuadruped.IRideTrajectory,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  gait: AutoMovieArchetypeQuadrupedGait.Gait | undefined,
  tempo: number,
  withers: number,
  rig: ReturnType<typeof readQuadrupedJoints>,
  dimensions: Readonly<Partial<Record<string, number>>>,
): AutoMovieArchetype.IAdmission<undefined> {
  const errors: IAutoMovieArchetypeError[] = [];
  const warnings: IAutoMovieArchetypeError[] = [];
  // The table's backward gait is taken only where the footwork backs a leg.
  const backward: AutoMovieArchetypeQuadrupedGait.Gait | undefined =
    species.table.backward;
  if (backward !== undefined)
    for (const [axis, which] of [
      ["gait", gait],
      ...trajectory.legs.map(
        (
          leg: AutoMovieArchetypeQuadruped.IRideLeg,
          k: number,
        ): [string, AutoMovieArchetypeQuadrupedGait.Gait | undefined] => [
          `legs[${k}].gait`,
          leg.gait,
        ],
      ),
    ] as const)
      if (which === backward)
        errors.push(createArchetypeError({
          kind: "parameter",
          archetype: species.archetype,
          axis,
          path: `$input.${axis}`,
          value: which,
          feasible: null,
          reason: `the ${backward} is the backward gait, taken only where the footwork backs a leg`,
          fix: "name a forward gait, and back the leg through the footwork",
        }));
  if (errors.length !== 0) return { success: false, value: null, errors };
  const domains: readonly IQuadrupedRideAdmissionDomain[] = species.table.order.map(
    (which: AutoMovieArchetypeQuadrupedGait.Gait): IQuadrupedRideAdmissionDomain => ({
      gait: which,
      ...rangeQuadrupedGaitArchetype(species, which, withers),
    }),
  );
  if (gait !== undefined)
    fixed(gait, trajectory.cruise);
  if (
    gait === undefined &&
    trajectory.legs.some(
      (leg: AutoMovieArchetypeQuadruped.IRideLeg): boolean =>
        leg.gait === undefined,
    )
  )
    speed(undefined, trajectory.cruise);
  trajectory.legs.forEach(
    (leg: AutoMovieArchetypeQuadruped.IRideLeg, k: number): void => {
      const fastest: number = plan.legSpans[k]!.fastest;
      const which: AutoMovieArchetypeQuadrupedGait.Gait =
        leg.gait ??
        gait ??
        calledQuadrupedChange(
          species,
          fastest,
          species.table.order[0]!,
          dimensions,
          rig.limbs.leftHind[0]!.y,
        );
      if (species.table.gaits[which] === undefined) fixed(which, fastest);
      else if (fastest >= rangeQuadrupedGaitArchetype(species, which, withers).minimum)
        speed(leg.gait ?? gait, fastest);
    },
  );
  trajectory.speeds?.forEach((value: number, index: number): void => {
    if (value > 0) speed(trajectory.legs[index]!.gait ?? gait, value);
  });
  for (const [value, distance] of [
    [trajectory.startSpeed ?? 0, 0],
    [trajectory.endSpeed ?? 0, plan.length],
  ] as const)
    if (value > 0)
      speed(trajectory.legs[legIndexQuadrupedRideAdmission(plan, distance)]!.gait ?? gait, value);

  // A hoof sunk deeper than its carpus or hock stands above it cannot be lifted clear of the footing.
  const clear: number = Math.min(
    ...AutoMovieArchetypeQuadrupedBody.LIMBS.map(
      (limb: AutoMovieArchetypeQuadrupedBody.Limb): number =>
        rig.limbs[limb][2]!.y - rig.limbs[limb][4]!.y,
    ),
  );
  for (const plane of trajectory.footing?.planes ?? []) {
    const depth: number = plane.yield?.depth ?? 0;
    if (depth >= clear)
      errors.push(createArchetypeError({
        kind: "parameter",
        archetype: species.archetype,
        axis: "footing",
        path: "$input.footing",
        value: depth,
        feasible: { kind: "range", minimum: 0, maximum: clear, unit: "m" },
        reason: `the ${plane.id} footing sinks a hoof ${depth} m, not below the ${clear} m its carpus or hock stands above it, so the hoof cannot be lifted clear`,
        fix: "Declare a shallower yield, or plan the passage as a plunge or a stuck interval.",
      }));
  }
  return errors.length === 0
    ? { success: true, value: undefined, ...(warnings.length ? { warnings } : {}) }
    : { success: false, value: null, errors, ...(warnings.length ? { warnings } : {}) };

  function fixed(which: AutoMovieArchetypeQuadrupedGait.Gait, value: number): void {
    const admitted: ReturnType<typeof readTimingQuadrupedGaitArchetype> =
      readTimingQuadrupedGaitArchetype(species, which, value, tempo, withers);
    warnings.push(...(admitted.warnings ?? []));
    if (!admitted.success) errors.push(...admitted.errors);
  }

  /**
   * Requested named gaits are strict; automatic requests need declared
   * coverage.
   */
  function speed(
    which: AutoMovieArchetypeQuadrupedGait.Gait | undefined,
    value: number,
  ): void {
    // Below the slowest gait's floor and above zero the slowest gait walks on at its slowest clock (`QuadrupedRideClock`).
    if (
      (which === undefined || which === domains[0]!.gait) &&
      value > 0 &&
      value < domains[0]!.minimum
    )
      return;
    if (which !== undefined) {
      fixed(
        which,
        prepareCollectedQuadrupedSpeed(species, which, withers)(value),
      );
      return;
    }
    if (
      domains.some(
        (domain: IQuadrupedRideAdmissionDomain): boolean =>
          value >= domain.minimum && value <= domain.maximum,
      )
    )
      return;
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: species.archetype,
      axis: "speed",
      path: "$input.speed",
      value,
      feasible: null,
      reason: `no declared gait covers ${value} m/s; available domains: ${domains.map((domain: IQuadrupedRideAdmissionDomain): string => `${domain.gait} [${domain.minimum}, ${domain.maximum}]`).join(", ")}`,
      fix: "Choose a covered speed or supply explicitly authored gait clocks covering it.",
    }));
  }
}
