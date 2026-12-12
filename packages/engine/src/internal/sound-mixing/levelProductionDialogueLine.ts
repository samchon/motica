import type { IAutoMovieLoudnessMeter } from "@automovie/interface";

import { createLoudnessMeter } from "../loudness-metering/createLoudnessMeter";
import { DIALOGUE_LEVELLING_RANGE_DB } from "./DIALOGUE_LEVELLING_RANGE_DB";
import type { ILevelProductionDialogueLineProps } from "./ILevelProductionDialogueLineProps";
import type { ILevelProductionDialogueLineResult } from "./ILevelProductionDialogueLineResult";

/**
 * Measure one dialogue line as the mixer places it, with its levelling gain.
 *
 * The mixer adds a mono line equally to both channels after its edge fade, so
 * the line is measured as that dual-mono stereo pair, which reads 3.01 LU above
 * the same samples measured as mono. A line shorter than one 400 ms gating
 * block is measured as one block over its whole length. The gain is the target
 * minus the measured loudness, bounded to ±12 dB, the range #4053 allows the
 * mix to correct.
 *
 * @param props The line's id, its placed samples' source, its edge fade and the
 *   target.
 * @returns The line's loudness as placed in LUFS and its gain in dB.
 * @throws When the line needs more than that range, or no block lifts it over
 *   the −70 LUFS absolute gate: it was generated at a level the mix should not
 *   hide. The refusal names its measured loudness.
 */
export function levelProductionDialogueLine(
  props: ILevelProductionDialogueLineProps,
): ILevelProductionDialogueLineResult {
  const meter: IAutoMovieLoudnessMeter = createLoudnessMeter(2);
  const placed: Float32Array = new Float32Array(props.samples.length * 2);
  for (let index: number = 0; index < props.samples.length; ++index) {
    const value: number = props.samples[index]! * props.fade(index);
    placed[index * 2] = value;
    placed[index * 2 + 1] = value;
  }
  meter.push(placed);
  const measured: number | null = meter.measure().integratedLufs;
  if (measured === null)
    throw new Error(
      `Dialogue line "${props.id}" measures below the −70 LUFS absolute gate as placed; it cannot be levelled to ${props.targetLufs} LUFS.`,
    );
  const gainDb: number = props.targetLufs - measured;
  if (Math.abs(gainDb) > DIALOGUE_LEVELLING_RANGE_DB)
    throw new Error(
      `Dialogue line "${props.id}" measures ${measured.toFixed(2)} LUFS as placed and needs ${gainDb.toFixed(2)} dB to reach ${props.targetLufs} LUFS, beyond the ±${DIALOGUE_LEVELLING_RANGE_DB} dB the mix corrects; generate it nearer the target.`,
    );
  return { measuredLufs: measured, gainDb };
}
