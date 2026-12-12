import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformanceSoft,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResult,
  IAutoMovieSoftAnchor,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareFindEnteredHumanSegment } from "../action-placement/prepareFindEnteredHumanSegment";
import { HumanPerformanceSoftBudget } from "../human-performance-reading/HumanPerformanceSoftBudget";
import { prepareHumanPerformanceCuffHandoff } from "../human-performance-reading/prepareHumanPerformanceCuffHandoff";
import { prepareHumanPerformanceSoftRims } from "../human-performance-reading/prepareHumanPerformanceSoftRims";
import { readHumanPerformancePerson } from "../human-performance-reading/readHumanPerformancePerson";
import { refuseRigidHumanPerformanceProp as refuseRigid } from "../human-performance-reading/refuseRigidHumanPerformanceProp";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { collectHumanGrips } from "../prop-custody/collectHumanGrips";
import type { HumanSoftBoundaryBoneReader } from "./HumanSoftBoundaryBoneReader";
import { prepareHumanSoftBoundaryBones } from "./prepareHumanSoftBoundaryBones";
import { prepareHumanSoftBoundarySeed } from "./prepareHumanSoftBoundarySeed";
import { prepareHumanSoftGripSockets } from "./prepareHumanSoftGripSockets";
import type { ISoftSettlement } from "./solve-human-performance-soft/ISoftSettlement";
import { admitMaterialContact } from "./solve-human-performance-soft/admitMaterialContact";
import { admitMaterialParticle } from "./solve-human-performance-soft/admitMaterialParticle";
import { nearest } from "./solve-human-performance-soft/nearest";
import { prepareSettlement } from "./solve-human-performance-soft/prepareSettlement";

/**
 * Solve a soft prop over the placed performance: what the performance prepares
 * once every action, stop and flight is resolved.
 * Parameter state: The performance.
 * Parameter props: The soft prop.
 * Returns the trajectory and any transfer or grip findings, or the failure
 * that prevented solving this prop.
 */
export function solveHumanPerformanceSoft(
  state: IHumanPerformanceState,
  { prop, grips: prepared }: IAutoMovieMotionHumanPerformanceState.IPropState,
): IAutoMovieResult<IAutoMovieMotionHumanPerformanceSoft.ISolved, IAutoMovieMotionError, IAutoMovieMotionHumanPerformanceSoft.ISolved | null> {
  const { subject, soft: domain, softSpan: span }: IAutoMovieMotionHumanProp =
    prop;
  if (domain === undefined) return refuseRigid(state, subject);
  const dt: number = domain.solver.fixedStepDuration;
  const budget = HumanPerformanceSoftBudget(subject, domain, state.end);
  if (!budget.success) return budget;
  const initial: ReturnType<typeof prepareHumanSoftBoundarySeed> = prepareHumanSoftBoundarySeed(state, domain, span, budget.value);
  if (initial.value === null)
    return { ...noHumanMotionValue(initial), warnings: [...(budget.warnings ?? []), ...(initial.warnings ?? [])] };
  const { seed, spans }: NonNullable<typeof initial.value> = initial.value;
  const count: number = spans === undefined ? budget.value : spans.length - 1;
  const through: number = spans === undefined || initial.success ? state.end : Math.min(state.end, count * dt);
  const boundary: ReturnType<typeof prepareHumanPerformanceSoftRims> =
    prepareHumanPerformanceSoftRims(seed);
  const rims: ReadonlyMap<string, readonly number[]> | undefined = boundary.value ?? undefined;

  // Keep the authored order and bind each closure against its solved prefix.
  const windows: readonly IAutoMovieMotionHumanPerformanceState.IGrip[] = (
    prepared ?? collectHumanGrips(state, subject, prop)
  )
    .filter(
      (g: IAutoMovieMotionHumanPerformanceState.IGrip): boolean =>
        g.bone === undefined,
    )
    .map(
      (
        g: IAutoMovieMotionHumanPerformanceState.IGrip,
      ): IAutoMovieMotionHumanPerformanceState.IGrip => ({
        ...g,
        start: Math.max(0, g.start),
        end: Math.min(through, g.end),
      }),
    )
    .filter(
      (g: IAutoMovieMotionHumanPerformanceState.IGrip): boolean =>
        g.end >= g.start,
    );
  const transfer =
    "lattice" in seed || seed.cuffHandoff === undefined
      ? undefined
      : prepareHumanPerformanceCuffHandoff(
          state,
          subject,
          seed,
          seed.cuffHandoff,
          rims,
          windows,
        );
  const errors: IAutoMovieMotionError[] = [
    ...(initial.success ? [] : initial.errors),
    ...(boundary.success ? [] : boundary.errors),
    ...(transfer?.success === false ? transfer.errors : []),
  ];
  const warnings: IAutoMovieMotionError[] = [...(budget.warnings ?? []), ...(initial.warnings ?? []), ...(boundary.warnings ?? []), ...(transfer?.warnings ?? [])];
  const handoff = transfer?.value ?? undefined;

  // The displayed bones of every person the domain or a grip names, read
  // before integrating (`prepareHumanSoftBoundaryBones`).
  const bones: HumanSoftBoundaryBoneReader =
    prepareHumanSoftBoundaryBones(state, seed, windows, count, dt);
  const socketOf: ReturnType<typeof prepareHumanSoftGripSockets> =
    prepareHumanSoftGripSockets(state, bones, windows);
  // The authored particles: a chosen material grip may not take one, and a
  // grip that holds one replaces its pin.
  const reserved: ReadonlySet<number> = new Set(
    seed.anchors.map(({ particle }: IAutoMovieSoftAnchor): number => particle),
  );
  const settlement: ISoftSettlement = prepareSettlement(
    state,
    seed,
    reserved,
    bones,
    dt,
    spans,
    windows,
    handoff,
  );
  const first: number = spans === undefined ? 0 : 1;
  const particles: number = seed.rest.length / 3;
  const oneCandidate: boolean = particles - 2 * first === 1;
  for (const window of windows) {
    const place: (step: number) => IAutoMovieVector3 = socketOf(
      window.subject,
      window.side,
    );
    const k: number = Math.min(count, Math.round(window.start / dt));
    const chosen: number | undefined = window.materialParticle;
    if (chosen !== undefined) {
      const hand: IAutoMovieVector3 = place(k);
      const particle = admitMaterialParticle(chosen, particles, first, reserved);
      const contact = particle.success ? admitMaterialContact(chosen, settlement.at(k), hand) : particle;
      if (!contact.success) {
        const person: IAutoMovieMotionHumanSegment.IPerson =
          readHumanPerformancePerson(state, window.subject);
        const segment: IAutoMovieMotionHumanSegment | undefined =
          prepareFindEnteredHumanSegment(person.segments)(window.start);
        for (const error of contact.errors)
          errors.push(toHumanMotionError({
            ...error,
            performer: window.subject,
            act: segment?.name ?? "",
            instance: segment === undefined ? 0 :
              person.segments.slice(0, segment.index + 1).filter(({ name }) => name === segment.name).length,
          }, window.start, hand, error.severity));
        continue;
      }
    }
    const particle: number = chosen ?? (
      oneCandidate ? first : nearest(settlement.at(k), place(k), first)
    );
    settlement.hold({
      particle,
      person: window.subject,
      side: window.side,
      start: window.start,
      end: window.end,
      place,
    });
  }
  const value: IAutoMovieMotionHumanPerformanceSoft.ISolved = {
    dt,
    ...settlement.finish(count),
    ...(rims === undefined ? {} : { rims }),
  };
  return errors.length === 0
    ? { success: true, value, warnings }
    : { success: false, value, errors, warnings };
}
