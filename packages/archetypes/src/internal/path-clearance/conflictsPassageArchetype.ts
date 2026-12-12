import type { IAutoMovieArchetypeError, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import type { IPassageSearchHull } from "./IPassageSearchHull";
import type { IPassageSearchPair } from "./IPassageSearchPair";
import { admitBodyPassageSearch } from "./admitBodyPassageSearch";
import { admitWindowPassageSearch } from "./admitWindowPassageSearch";
import { placePassageSearch } from "./placePassageSearch";
import { scanPassageSearch } from "./scanPassageSearch";
import { separationPassageSearch } from "./separationPassageSearch";

/**
 * Every interval in which a pair of bodies comes inside its margin, in time
 * order.
 */
export function conflictsPassageArchetype(
  archetype: string,
  props: AutoMovieArchetypePassage.IProps,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypePassage.IConflict[]> {
  const participants: readonly AutoMovieArchetypePassage.IParticipant[] = props.participants;
  if (participants.length === 0) return { success: true, value: [] };
  const obstacles: readonly AutoMovieArchetypePassage.IObstacle[] = props.obstacles ?? [];
  const from: number = props.from ?? 0;
  const to: number =
    props.to ??
    Math.max(
      from,
      ...participants.map(
        (participant: AutoMovieArchetypePassage.IParticipant): number => participant.plan.end,
      ),
    );
  const window = admitWindowPassageSearch(archetype, from, to, props.step);
  const names: Set<string> = new Set();
  const errors: IAutoMovieArchetypeError[] = window.success ? [] : [...window.errors];
  const moving: IHull[] = admitBodies("participants", participants);
  const fixed: IHull[] = admitBodies("obstacles", obstacles);
  if (errors.length !== 0) return { success: false, value: null, errors };

  function admitBodies(
    field: "participants" | "obstacles",
    bodies: readonly AutoMovieArchetypePassage.IObstacle[],
  ): IHull[] {
    const admitted: IHull[] = [];
    for (const [index, body] of bodies.entries()) {
      const result = admitBodyPassageSearch(archetype, `${field}[${index}]`, body, names);
      if (result.success) admitted.push(result.value);
      else errors.push(...result.errors);
    }
    return admitted;
  }

  // The instants: every step from the first second, and the last.
  const times: number[] = [];
  for (let k: number = 0; from + k * props.step < to; ++k)
    times.push(from + k * props.step);
  times.push(to);
  const placed: IAutoMovieVector3[][][] = times.map(
    (seconds: number): IAutoMovieVector3[][] =>
      participants.map(
        (participant: AutoMovieArchetypePassage.IParticipant, index: number): IAutoMovieVector3[] =>
          placePassageSearch(participant.plan, moving[index]!.points, seconds),
      ),
  );

  // Each pair measures from both bodies' placements at a second.
  const pairs: IPair[] = [];
  participants.forEach((subject: AutoMovieArchetypePassage.IParticipant, i: number): void => {
    for (let j: number = i + 1; j < participants.length; ++j)
      pairs.push({
        subject: subject.id,
        other: participants[j]!.id,
        required: Math.max(moving[i]!.margin, moving[j]!.margin),
        at: (seconds: number): number =>
          separationPassageSearch(
            placePassageSearch(
              subject.plan,
              moving[i]!.points,
              seconds,
            ),
            placePassageSearch(
              participants[j]!.plan,
              moving[j]!.points,
              seconds,
            ),
          ) -
          moving[i]!.radius -
          moving[j]!.radius,
        sampled: (k: number): number =>
          separationPassageSearch(
            placed[k]![i]!,
            placed[k]![j]!,
          ) -
          moving[i]!.radius -
          moving[j]!.radius,
      });
    fixed.forEach((obstacle: IHull, o: number): void => {
      pairs.push({
        subject: subject.id,
        other: obstacles[o]!.id,
        required: Math.max(moving[i]!.margin, obstacle.margin),
        at: (seconds: number): number =>
          separationPassageSearch(
            placePassageSearch(
              subject.plan,
              moving[i]!.points,
              seconds,
            ),
            obstacle.points,
          ) -
          moving[i]!.radius -
          obstacle.radius,
        sampled: (k: number): number =>
          separationPassageSearch(
            placed[k]![i]!,
            obstacle.points,
          ) -
          moving[i]!.radius -
          obstacle.radius,
      });
    });
  });
  const conflicts: AutoMovieArchetypePassage.IConflict[] = pairs
    .flatMap((pair: IPair): AutoMovieArchetypePassage.IConflict[] =>
      scanPassageSearch(pair, times),
    )
    .sort((a: AutoMovieArchetypePassage.IConflict, b: AutoMovieArchetypePassage.IConflict): number => a.from - b.from);
  return { success: true, value: conflicts };
}

type IHull = IPassageSearchHull;

type IPair = IPassageSearchPair;
