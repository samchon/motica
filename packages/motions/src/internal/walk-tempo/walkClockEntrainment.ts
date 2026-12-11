import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResult,
} from "@automovie/interface";

import { walkCadenceStrikes } from "../walk-cadence/walkCadenceStrikes";
import type { IWalkDrill } from "../locomotion/IWalkDrill";
import { type IWalkTempoClock } from "./IWalkTempoClock";
import { type IWalkTempoStrike } from "./IWalkTempoStrike";
import { walkTempoEntrainment } from "./walkTempoEntrainment";
import { walkTempoStrikes } from "./walkTempoStrikes";

/**
 * Read the cue and phase correction for this sequence of heel strikes.
 *
 * @param context The current walk's cue, discipline and time origin.
 * @param planned The nominal action's events and duration.
 * @returns The two-way film clock, or null when the gait is unlocked.
 */
export function walkClockEntrainment(
  context: IAutoMovieMotionHumanActionContext<
    Omit<IAutoMovieMotionHumanWalkParams, "pace">
  >,
  planned: Pick<IAutoMovieMotionHumanActionPlan, "end" | "events">,
  drill?: IWalkDrill,
): IAutoMovieResult<IWalkTempoClock | null, IAutoMovieMotionError> {
  if (context.params.cadence === undefined) return { success: true, value: null };
  const strikes: IWalkTempoStrike[] = walkTempoStrikes(planned);
  const entrained: ReturnType<typeof walkCadenceStrikes> = walkCadenceStrikes(
    context,
    context.params.cadence,
    strikes,
    drill,
  );
  if (!entrained.success) return entrained;
  const times: number[] | null = entrained.value;
  if (times === null) return { ...entrained, value: null };
  const placed: ReturnType<typeof walkTempoEntrainment> = walkTempoEntrainment(
    context,
    strikes,
    times.map((time: number): number => time - context.offset),
  );
  const warnings: IAutoMovieMotionError[] = [...(entrained.warnings ?? []), ...(placed.warnings ?? [])];
  return { ...placed, value: placed.value ?? null, ...(warnings.length === 0 ? {} : { warnings }) };
}
