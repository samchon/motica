import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { reinBackPhaseEquineFootwork } from "../equine-footing/reinBackPhaseEquineFootwork";
import type { IQuadrupedRideClockClock } from "../quadruped-placement/IQuadrupedRideClockClock";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { IQuadrupedStridePlanMoved } from "./IQuadrupedStridePlanMoved";
import type { IQuadrupedStridePlanPlan } from "./IQuadrupedStridePlanPlan";
import type { IQuadrupedStridePlanPreparedStride } from "./IQuadrupedStridePlanPreparedStride";
import type { IQuadrupedStridePlanStride } from "./IQuadrupedStridePlanStride";
import { QUADRUPED_STRIDE_PLAN_STEPS } from "./QUADRUPED_STRIDE_PLAN_STEPS";
import type { QuadrupedStridePlanDecide } from "./QuadrupedStridePlanDecide";
import { admitQuadrupedPhase } from "./admitQuadrupedPhase";
import { phaseQuadrupedGaitArchetype } from "./phaseQuadrupedGaitArchetype";
import { shiftQuadrupedGaitChange } from "./shiftQuadrupedGaitChange";

/**
 * Build the phase table and stride decisions on a prepared clock.
 * @param species The ride's species and table.
 * @param clock The prepared clock, including any holds.
 * @param decide The stride decision.
 * @param initial The stride assumed before the trajectory.
 * @param moved Landings moved by technique planners.
 * @returns The plan or the phase capacity or landing-order finding.
 */
export function buildQuadrupedStridePlan(
  species: AutoMovieArchetypeQuadruped.ISpecies,
  clock: IQuadrupedRideClockClock,
  decide: QuadrupedStridePlanDecide,
  initial: IQuadrupedStridePlanStride,
  moved: readonly IQuadrupedStridePlanMoved[] = [],
): AutoMovieArchetype.IAdmission<IQuadrupedStridePlanPlan> {
  const step: number = (clock.movingEnd - clock.start) / QUADRUPED_STRIDE_PLAN_STEPS;
  const warnings: IAutoMovieArchetypeError[] = [];
  const first: IQuadrupedStridePlanStride = decide(clock.at(clock.start), initial);
  const strides: IQuadrupedStridePlanStride[] = [
    first,
    decide(clock.at(clock.start), first),
  ];
  const phases: number[] = [0];
  for (let i: number = 0; i < QUADRUPED_STRIDE_PLAN_STEPS; i++) {
    const current: IQuadrupedStridePlanStride = strides[Math.floor(
      phases[i]!,
    )]!;
    const reading: AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITiming> =
      clock.timing[current.gait](clock.filmAt(clock.start + (i + 0.5) * step));
    warnings.push(...(reading.warnings ?? []));
    if (!reading.success) return { ...reading, warnings };
    const advanced: AutoMovieArchetype.IAdmission<number> = admitQuadrupedPhase(
      species.archetype,
      phases[i]!,
      step,
      reading.value.stride,
      QUADRUPED_STRIDE_PLAN_STEPS,
    );
    warnings.push(...(advanced.warnings ?? []));
    if (!advanced.success) return { ...advanced, warnings };
    const next: number = advanced.value;
    for (let n: number = Math.floor(phases[i]!) + 1; n <= next; n++)
      strides[n + 1] = decide(
        clock.at(
          clock.filmAt(
            clock.start + (i + (n - phases[i]!) / (next - phases[i]!)) * step,
          ),
        ),
        strides[n]!,
      );
    phases.push(next);
  }
  const overrides: Map<string, number> = new Map(
    moved.map((entry: IQuadrupedStridePlanMoved): [string, number] => [
      `${entry.limb}:${entry.index}`,
      entry.phase,
    ]),
  );
  function strideOf(index: number): IQuadrupedStridePlanPreparedStride {
    return committed[Math.max(0, Math.min(committed.length - 1, index))]!;
  }
  function secondsAtPhase(phase: number): number {
    let low: number = 0;
    let high: number = QUADRUPED_STRIDE_PLAN_STEPS;
    while (high - low > 1) {
      const middle: number = (low + high) >> 1;
      if (phases[middle]! <= phase) low = middle;
      else high = middle;
    }
    return clock.filmAt(
      clock.start +
        (low + (phase - phases[low]!) / (phases[high]! - phases[low]!)) *
          step,
    );
  }
  // Each change of gait or lead turns the landing pattern by a shift chosen at its stride start, so no swing is stretched or squeezed past the steady spans of the two gaits (`shiftQuadrupedGaitChange`); the shift holds until the next change.
  const shifts: number[] = [0];
  for (let n: number = 1; n < strides.length; n++) {
    const t: number = secondsAtPhase(
      Math.min(n, phases[QUADRUPED_STRIDE_PLAN_STEPS]!),
    );
    const previous: IQuadrupedStridePlanStride = strides[n - 1]!;
    const next: IQuadrupedStridePlanStride = strides[n]!;
    const before: AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITiming> =
      clock.timing[previous.gait](t);
    const after: AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITiming> =
      previous.gait === next.gait ? before : clock.timing[next.gait](t);
    warnings.push(...(before.warnings ?? []));
    if (previous.gait !== next.gait) warnings.push(...(after.warnings ?? []));
    if (!before.success || !after.success)
      return {
        success: false,
        value: null,
        errors: [
          ...(!before.success ? before.errors : []),
          ...(previous.gait !== next.gait && !after.success ? after.errors : []),
        ],
        warnings,
      };
    shifts.push(
      shifts[n - 1]! +
        shiftQuadrupedGaitChange(
          species,
          previous,
          next,
          before.value,
          after.value,
        ),
    );
  }
  const committed: IQuadrupedStridePlanPreparedStride[] = strides.map(
    (stride: IQuadrupedStridePlanStride): IQuadrupedStridePlanPreparedStride => ({
      ...stride,
      timing(t: number): AutoMovieArchetypeQuadrupedGait.ITiming {
        const read: AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITiming> =
          clock.timing[stride.gait](t);
        if (!read.success)
          throw new AggregateError(read.errors, "An admitted stride lost its timing domain");
        return read.value;
      },
    }),
  );
  function landing(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
    index: number,
  ): number {
    const stride: IQuadrupedStridePlanStride = strideOf(index);
    return (
      overrides.get(`${limb}:${index}`) ??
      index +
        shifts[Math.max(0, Math.min(shifts.length - 1, index))]! +
        (stride.reinBack
          ? reinBackPhaseEquineFootwork(limb)
          : phaseQuadrupedGaitArchetype(species, stride, limb))
    );
  }
  for (const [index, entry] of moved.entries()) {
    const before: number = landing(entry.limb, entry.index - 1);
    const after: number = landing(entry.limb, entry.index + 1);
    if (before >= entry.phase || entry.phase >= after) {
      const refusal: ReturnType<typeof refuseArchetypeOperation> = refuseArchetypeOperation({
        kind: "parameter",
        archetype: species.archetype,
        axis: `gait.landings[${index}].phase`,
        value: entry.phase,
        feasible: before < after
          ? { kind: "range", minimum: before, maximum: after, open: "both", unit: "cycles" }
          : null,
        reason: `A moved ${entry.limb} landing must stay between its neighbours`,
        fix: "Move the landing to a phase strictly between its neighbours.",
      });
      return { ...refusal, warnings };
    }
  }
  const value: IQuadrupedStridePlanPlan = {
    total: phases[QUADRUPED_STRIDE_PLAN_STEPS]!,
    strideOf,
    phaseAt: (t: number): number => {
      const at: number = Math.max(
        0,
        Math.min(QUADRUPED_STRIDE_PLAN_STEPS, (clock.movingAt(t) - clock.start) / step),
      );
      const i: number = Math.min(QUADRUPED_STRIDE_PLAN_STEPS - 1, Math.floor(at));
      return phases[i]! + (phases[i + 1]! - phases[i]!) * (at - i);
    },
    secondsAt: secondsAtPhase,
    landing,
    latest: (
      limb: AutoMovieArchetypeQuadrupedBody.Limb,
      phase: number,
    ): number => {
      let m: number = Math.floor(phase);
      while (landing(limb, m + 1) <= phase) m++;
      while (landing(limb, m) > phase) m--;
      return m;
    },
  };
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
