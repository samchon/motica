import type {
  IAutoMovieIntent,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanSustainedForce,
} from "@automovie/interface";

import { AutoMovieMotionHumanRefusal } from "../../law/AutoMovieMotionHumanRefusal";
import { warnHumanRefusal } from "../human-refusal-diagnostics/warnHumanRefusal";
import { HumanPerformanceState } from "../performance-state/HumanPerformanceState";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { IHumanPlacementSession } from "../performance-state/IHumanPlacementSession";
import type { IHumanRecordedPlacement } from "../performance-state/IHumanRecordedPlacement";
import type { IGiven } from "../performance-state/human-performance-entities/IGiven";
import { dirtyAhead } from "../performance-state/human-performance-entities/dirtyAhead";
import { given } from "../performance-state/human-performance-entities/given";
import { leading } from "../performance-state/human-performance-entities/leading";
import { ordered } from "../performance-state/human-performance-entities/ordered";
import { pending } from "../performance-state/human-performance-entities/pending";
import { performers } from "../performance-state/human-performance-entities/performers";
import { plan } from "../performance-state/human-performance-entities/plan";
import { replan } from "../performance-state/human-performance-entities/replan";
import { track } from "../performance-state/human-performance-entities/track";
import type { ITracks } from "../performance-state/human-performance-entities/track/ITracks";
import { exerted } from "../performance-state/human-performance-forces/exerted";
import { resolve as humanPerformanceForcesResolve } from "../performance-state/human-performance-forces/resolve";
import { sameForces } from "../performance-state/human-performance-forces/sameForces";
import { flushDirtyPerformers } from "./prepare-human-playback-state/flushDirtyPerformers";
import { refuseShiftingCues } from "./prepare-human-playback-state/refuseShiftingCues";
import { refuseShiftingForces } from "./prepare-human-playback-state/refuseShiftingForces";
import { sameTracks } from "./prepare-human-playback-state/sameTracks";

/**
 * Resolve entity cues and action-exerted forces in one coordinated reconciliation
 * pass, finalizing only the converged state and reusing clean entity and
 * performer placements.
 *
 * Follows incremental change-propagation over a dependency DAG (Alpern, Hoover,
 * Rosen, Sweeney and Zadeck 1990, "Incremental evaluation of computational
 * circuits", SODA 1990): provisional passes skip final settlement, only cued
 * `ahead` entities and their transitive readers are replanned, and unaffected
 * performers reuse their first-pass placements when reconciled.
 */
export function prepareHumanPlaybackState(
  input: IAutoMovieMotionHumanPerformance.IInput,
): IHumanPerformanceState {
  const rawEntities: readonly IAutoMovieMotionHumanPerformance.IEntity[] =
    input.entities ?? [];
  const session: IHumanPlacementSession = {
    recorded: new Map<IAutoMovieIntent, IHumanRecordedPlacement>(),
    unrecordedSubjects: new Set<string>(),
  };
  if (rawEntities.length === 0) {
    const first: HumanPerformanceState = new HumanPerformanceState(
      input,
      [],
      [],
      { provisional: true, placement: session },
    );
    let givenForces: IAutoMovieMotionHumanSustainedForce[] = exerted(
      input,
      first,
    );
    if (givenForces.length === 0) {
      first.finalize();
      givenForces = exerted(input, first);
      if (givenForces.length === 0) return first;
    }
    const dirtyForceSubjects: Set<string> = new Set<string>(
      givenForces.map(
        (force: IAutoMovieMotionHumanSustainedForce): string => force.subject,
      ),
    );
    const reuse: ReadonlyMap<IAutoMovieIntent, IHumanRecordedPlacement> =
      flushDirtyPerformers(input, session, new Set(), dirtyForceSubjects);
    const second: HumanPerformanceState = new HumanPerformanceState(
      input,
      [],
      givenForces,
      { placement: { reuse, reusedEntries: new Set() } },
    );
    if (!sameForces(exerted(input, second), givenForces))
      warnHumanRefusal(refuseShiftingForces(givenForces));
    return second;
  }

  const order: readonly number[] = ordered(input, rawEntities);
  const led: readonly boolean[] = leading(input, rawEntities, order);
  const ahead: readonly number[] = order.filter(
    (index: number): boolean => !led[index]!,
  );
  const after: readonly number[] = order.filter(
    (index: number): boolean => led[index]!,
  );
  const firstEntities: IAutoMovieMotionHumanPerformanceState.IPlannedEntity[] =
    pending(rawEntities, led);
  plan(firstEntities, ahead, track([]), []);
  const first: HumanPerformanceState = new HumanPerformanceState(
    input,
    firstEntities,
    [],
    { provisional: true, placement: session },
  );
  let forces1: IAutoMovieMotionHumanSustainedForce[] = exerted(input, first);
  let cues1: readonly IGiven[] = given(input, first, rawEntities);
  let tracks1: ITracks = track(cues1);
  let dirtyIndices: Set<number> = dirtyAhead(rawEntities, ahead, tracks1);
  if (forces1.length === 0 && dirtyIndices.size === 0) {
    first.finalize();
    forces1 = exerted(input, first);
    cues1 = given(input, first, rawEntities);
    tracks1 = track(cues1);
    dirtyIndices = dirtyAhead(rawEntities, ahead, tracks1);
    if (forces1.length === 0 && dirtyIndices.size === 0) {
      if (after.length !== 0)
        plan(first.entities, after, tracks1, performers(first));
      return first;
    }
  }

  const hasAheadCue: boolean = dirtyIndices.size !== 0;
  const dirtyEntityIds: Set<string> = new Set<string>();
  for (const index of dirtyIndices) dirtyEntityIds.add(rawEntities[index]!.id);
  const nextEntities: readonly IAutoMovieMotionHumanPerformanceState.IPlannedEntity[] =
    hasAheadCue
      ? replan(firstEntities, rawEntities, led, ahead, dirtyIndices, tracks1)
      : firstEntities;
  const dirtyForceSubjects: Set<string> = new Set<string>(
    forces1.map(
      (force: IAutoMovieMotionHumanSustainedForce): string => force.subject,
    ),
  );
  const reuse: ReadonlyMap<IAutoMovieIntent, IHumanRecordedPlacement> =
    flushDirtyPerformers(input, session, dirtyEntityIds, dirtyForceSubjects);
  const second: HumanPerformanceState = new HumanPerformanceState(
    input,
    nextEntities,
    forces1,
    { placement: { reuse, reusedEntries: new Set() } },
  );
  const forces2: IAutoMovieMotionHumanSustainedForce[] = exerted(input, second);
  const cues2: readonly IGiven[] = given(input, second, rawEntities);
  const tracks2: ITracks = track(cues2);
  const forcesMatch: boolean = sameForces(forces2, forces1);
  const cuesMatch: boolean =
    !hasAheadCue || sameTracks(cues1, tracks1, cues2, tracks2);
  const dirtyAfter2: Set<number> = hasAheadCue
    ? dirtyIndices
    : dirtyAhead(rawEntities, ahead, tracks2);
  const newAheadCue: boolean = !hasAheadCue && dirtyAfter2.size !== 0;

  let resolved: IHumanPerformanceState = second;
  let finalTracks: ITracks = tracks2;
  if (!forcesMatch) {
    if (!hasAheadCue) {
      warnHumanRefusal(refuseShiftingForces(forces1));
      resolved = second;
      finalTracks = tracks2;
    } else {
      if (forces1.length !== 0) {
        const check: HumanPerformanceState = new HumanPerformanceState(
          input,
          firstEntities,
          forces1,
          { provisional: true },
        );
        if (!sameForces(exerted(input, check), forces1))
          warnHumanRefusal(refuseShiftingForces(forces1));
      }
      const third: HumanPerformanceState = new HumanPerformanceState(
        input,
        nextEntities,
        forces2,
      );
      if (!sameForces(exerted(input, third), forces2))
        warnHumanRefusal(refuseShiftingForces(forces2));
      const cues3: readonly IGiven[] = given(input, third, rawEntities);
      const tracks3: ITracks = track(cues3);
      if (!sameTracks(cues1, tracks1, cues3, tracks3))
        warnHumanRefusal(refuseShiftingCues(cues1));
      resolved = third;
      finalTracks = tracks3;
    }
  } else if (!cuesMatch) {
    warnHumanRefusal(refuseShiftingCues(cues1));
  } else if (newAheadCue) {
    const nextAfter2: IAutoMovieMotionHumanPerformanceState.IPlannedEntity[] =
      replan(firstEntities, rawEntities, led, ahead, dirtyAfter2, tracks2);
    let third: IHumanPerformanceState;
    try {
      third = humanPerformanceForcesResolve(
        input,
        (
          exertedForces: readonly IAutoMovieMotionHumanForce[],
        ): IHumanPerformanceState =>
          new HumanPerformanceState(input, nextAfter2, exertedForces),
      );
    } catch (error) {
      if (!(error instanceof AutoMovieMotionHumanRefusal)) throw error;
      warnHumanRefusal(error);
      third = second;
    }
    const cues3: readonly IGiven[] = given(input, third, rawEntities);
    const tracks3: ITracks = track(cues3);
    if (!sameTracks(cues2, tracks2, cues3, tracks3))
      warnHumanRefusal(refuseShiftingCues(cues2));
    resolved = third;
    finalTracks = tracks3;
  }

  if (after.length !== 0)
    plan(resolved.entities, after, finalTracks, performers(resolved));
  return resolved;
}
