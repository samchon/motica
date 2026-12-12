import { AutoMovieEngineEditorial } from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMoviePlaybackEntry,
  IAutoMoviePlaybackEvent,
  IAutoMovieSequence,
  IAutoMovieShot,
  IAutoMovieResult,
} from "@automovie/interface";
import { isDeepStrictEqual } from "node:util";

import type { AutoMovieCliMotionTake } from "../../motionTake/AutoMovieCliMotionTake";
import { motionTakeConstraint } from "./motionTakeConstraint";

/**
 * Refuse a branch that changes the original editorial view through the Human
 * join.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States the boundary whose placement and cues must remain fixed.
 * @evidence contracts/development/implementation.md#principled-implementation Compares the admitted affine placement, visible bounds, prior shots and projected event ownership on the original output clock. A matching snapshot alone cannot admit an edit that changes a prior rate, trim, transition or event.
 * @evidence contracts/development/implementation.md#efficient-algorithms Uses the prepared layouts from anchor resolution to locate the join and compare the visible placements. Projects each full edit with the engine event reader, which builds its own playback layout, then compares only cues through the join. The input layouts and temporary event lists stay local to the check.
 */
export function verifyMotionTakeEditPrefix(
  original: AutoMovieCliMotionTake.ICutTimeline,
  branch: AutoMovieCliMotionTake.ICutTimeline,
  selected: number,
  sourceJoin: number,
): IAutoMovieResult<null, IAutoMovieConstraintError> {
  const selectedEntry: IAutoMoviePlaybackEntry =
    original.prepared.timeline.entries[selected]!;
  const selectedShot: IAutoMovieShot = original.prepared.shotById.get(
    selectedEntry.shot,
  )!.shot;
  const alternateShot: IAutoMovieShot = branch.prepared.shotById.get(
    selectedEntry.shot,
  )!.shot;
  if (
    selectedShot.scene !== alternateShot.scene ||
    selectedShot.camera !== alternateShot.camera ||
    !isDeepStrictEqual(selectedShot.cameraMotion, alternateShot.cameraMotion) ||
    !isDeepStrictEqual(
      selectedShot.objectMotions,
      alternateShot.objectMotions,
    ) ||
    !isDeepStrictEqual(selectedShot.lightMotions, alternateShot.lightMotions)
  )
    return refuse("shots", { original: selectedShot, branch: alternateShot },
      `take-anchor: branch changes shot staging or camera ${selectedEntry.shot}`);

  let seam: number = original.prepared.timeline.runtime;
  for (const entry of original.prepared.timeline.entries.slice(selected)) {
    if (entry.shot !== selectedEntry.shot) continue;
    const placement: IAutoMovieSequence["shots"][number] =
      original.sequence.shots[entry.entry]!;
    const end: number =
      placement.exactSourceEnd ??
      (placement.trim
        ? placement.trim.start + placement.trim.duration
        : selectedShot.duration);
    if (sourceJoin > end) continue;
    seam =
      entry.start +
      Math.max(0, (sourceJoin - entry.offset) / (entry.playbackRate ?? 1));
    break;
  }
  if (original.sequence.fps !== branch.sequence.fps)
    return refuse("sequence.fps", { original: original.sequence.fps, branch: branch.sequence.fps },
      "take-anchor: branch changes the edit frame rate");

  const before: IAutoMoviePlaybackEntry[] =
    original.prepared.timeline.entries.filter(
      (entry): boolean => entry.start <= seam,
    );
  const after: IAutoMoviePlaybackEntry[] =
    branch.prepared.timeline.entries.filter(
      (entry): boolean => entry.start <= seam,
    );
  if (before.length !== after.length)
    return refuse("sequence.shots", { original: before.length, branch: after.length, seam },
      "take-anchor: branch changes the edit prefix entries");
  for (const [index, entry] of before.entries()) {
    const candidate: IAutoMoviePlaybackEntry = after[index]!;
    if (
      entry.shot !== candidate.shot ||
      entry.start !== candidate.start ||
      entry.offset !== candidate.offset ||
      entry.playbackRate !== candidate.playbackRate ||
      Math.min(entry.start + entry.played, seam) !==
        Math.min(candidate.start + candidate.played, seam) ||
      !isDeepStrictEqual(
        original.sequence.shots[index]?.transition,
        branch.sequence.shots[index]?.transition,
      )
    )
      return refuse(`sequence.shots[${index}]`, { original: entry, branch: candidate, seam },
        `take-anchor: branch changes edit prefix entry ${index}`);
    if (
      entry.shot !== selectedEntry.shot &&
      !isDeepStrictEqual(
        original.prepared.shotById.get(entry.shot)?.shot,
        branch.prepared.shotById.get(entry.shot)?.shot,
      )
    )
      return refuse("shots", { shot: entry.shot, seam }, `take-anchor: branch changes prior shot ${entry.shot}`);
  }

  /** Project the event plays that the audience has reached at the join. */
  function events(cut: typeof original): IAutoMoviePlaybackEvent[] {
    return AutoMovieEngineEditorial.sequenceEventTimeline(cut.sequence, [
      ...cut.shots,
    ]).filter(
      (event: IAutoMoviePlaybackEvent): boolean => event.globalTime <= seam,
    );
  }
  const previousEvents: IAutoMoviePlaybackEvent[] = events(original);
  const changedEvents: IAutoMoviePlaybackEvent[] = events(branch);
  if (!isDeepStrictEqual(previousEvents, changedEvents))
    return refuse("sequence.events", { original: previousEvents, branch: changedEvents, seam },
      "take-anchor: branch changes event ownership through the edit prefix");
  return { success: true, value: null };

  function refuse(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
    return { success: false, value: null, errors: [motionTakeConstraint(`$input.branch.${path}`, value,
      "The original shared editorial prefix and source placement.", reason,
      "Keep the source edit unchanged through the continuation seam.")] };
  }
}
