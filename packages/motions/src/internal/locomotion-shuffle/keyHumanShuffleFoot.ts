import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanLegKey } from "../prepared-tracks/IHumanLegKey";
import { prepareHumanPathKeys } from "../prepared-tracks/prepareHumanPathKeys";
import type { IHumanShuffle } from "./IHumanShuffle";
import type { IHumanShuffleFeet } from "./IHumanShuffleFeet";
import type { IHumanShuffleSpan } from "./IHumanShuffleSpan";
import { prepareSwingHumanShuffleFoot } from "./prepareSwingHumanShuffleFoot";

/**
 * A foot's keys through its steps: each window on a minimum-jerk curve (Flash
 * and Hogan 1985), at rest at both ends, keyed as closely as the evaluator's
 * curves need to keep the foot on its swing. A window that opens where the last
 * one closes shares its key.
 */
export function keyHumanShuffleFoot(
  body: IAutoMovieMotionHumanBody,
  shuffle: IHumanShuffle,
  feet: readonly IHumanShuffleFeet[],
  side: AutoMovieHumanSide,
  windows: readonly IHumanShuffleSpan[],
): IAutoMovieResult<IHumanLegKey[], IAutoMovieMotionError, IHumanLegKey[] | null> {
  const prepareSwing: (
    index: number,
  ) => (ratio: number) => IAutoMovieMotionHumanFoot.IPlacement =
    prepareSwingHumanShuffleFoot(body, shuffle, feet, side);
  const keys: IHumanLegKey[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const [index, { start, end }] of windows.entries()) {
    const span: number = end - start;
    const swing: (ratio: number) => IAutoMovieMotionHumanFoot.IPlacement =
      prepareSwing(index);
    const prepared: ReturnType<typeof prepareHumanPathKeys> = prepareHumanPathKeys(
      (t: number): IAutoMovieRigidTransform => {
        const foot: IAutoMovieMotionHumanFoot.IPlacement = swing(
          (t - start) / span,
        );
        return { position: foot.ankle, rotation: foot.rotation };
      },
      [start, end],
      [start, start + span / 2, end],
    );
    warnings.push(...(prepared.warnings ?? []));
    if (!prepared.success) {
      errors.push(...prepared.errors);
      continue;
    }
    // Each later swing can report a finding, but cannot bridge a lost landing.
    if (errors.length !== 0) continue;
    for (const { type, time, point, rotation } of prepared.value) {
      if ((keys.at(-1)?.time ?? -Infinity) >= time) continue;
      keys.push({ type, time, ankle: point, rotation });
    }
  }
  const notes: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value: keys, ...notes }
    : { success: false, value: keys.length === 0 ? null : keys, errors, ...notes };
}
