import {
  AutoMovieEngineEditorial,
  AutoMovieEngineMotionTake,
  AutoMovieEnginePlayback,
} from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieCut,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieCliMotionTake } from "../../motionTake/AutoMovieCliMotionTake";
import type { IAutoMovieCliMotionTakeSource } from "../../motionTake/IAutoMovieCliMotionTakeSource";
import type { IResolvedMotionTakeCut } from "./IResolvedMotionTakeCut";

/**
 * Admit the registered edit and resolve one exact occurrence through the
 * editorial owner.
 *
 * @param source The take source's edit and authored shots.
 * @param selection The saved anchor or the selected output time.
 * @returns The cut sequence, its prepared timeline and the resolved anchor.
 */
export function resolveMotionTakeCut(
  { edit, shots }: Pick<IAutoMovieCliMotionTakeSource, "edit" | "shots">,
  selection: Parameters<
    typeof AutoMovieEngineMotionTake.resolveMotionTakeAnchor
  >[2],
): IAutoMovieResult<IResolvedMotionTakeCut, IAutoMovieConstraintError, AutoMovieCliMotionTake.ICutTimeline | null> {
  const cut: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(edit, [
    ...shots,
  ]);
  if (!cut.success) return cut;
  const { sequence } = cut.value;
  const prepared: ReturnType<
    typeof AutoMovieEnginePlayback.preparePlaybackTimeline
  > = AutoMovieEnginePlayback.preparePlaybackTimeline(sequence, shots);
  const value: AutoMovieCliMotionTake.ICutTimeline = { sequence, shots, prepared };
  const anchored: ReturnType<typeof AutoMovieEngineMotionTake.resolveMotionTakeAnchor> =
    AutoMovieEngineMotionTake.resolveMotionTakeAnchor(sequence, prepared, selection);
  const warnings: readonly IAutoMovieConstraintError[] = [...(cut.warnings ?? []), ...(anchored.warnings ?? [])];
  return anchored.success
    ? { success: true, value: { ...value, anchor: anchored.value }, ...(warnings.length !== 0 ? { warnings } : {}) }
    : { ...anchored, value, ...(warnings.length !== 0 ? { warnings } : {}) };
}
