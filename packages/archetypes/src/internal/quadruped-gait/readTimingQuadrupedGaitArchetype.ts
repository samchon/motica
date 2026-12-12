import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { prepareTimingQuadrupedGaitArchetype } from "./prepareTimingQuadrupedGaitArchetype";

/** Read an authored gait and speed, preserving the original clock findings. */
export function readTimingQuadrupedGaitArchetype(
  species: AutoMovieArchetypeQuadrupedGait.ClockSource,
  gait: AutoMovieArchetypeQuadrupedGait.Gait,
  speed: number,
  tempo: number = 0,
  withers: number = species.table.reference,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITiming> {
  const prepared: ReturnType<typeof prepareTimingQuadrupedGaitArchetype> =
    prepareTimingQuadrupedGaitArchetype(species, gait, tempo, withers);
  if (!prepared.success) return prepared;
  const result: ReturnType<AutoMovieArchetypeQuadrupedGait.TimingReader> = prepared.value(speed);
  return prepared.warnings === undefined
    ? result
    : { ...result, warnings: [...prepared.warnings, ...(result.warnings ?? [])] };
}
