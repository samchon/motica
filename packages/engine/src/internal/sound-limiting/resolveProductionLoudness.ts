import type {
  IAutoMovieLoudnessIntent,
  IAutoMovieRenderedProductionSound,
} from "@automovie/interface";

import { AutoMovieEngineEbuR128Loudness } from "../../sound/AutoMovieEngineEbuR128Loudness";
import { TRUE_PEAK_LIMITER } from "./TRUE_PEAK_LIMITER";

/**
 * Resolve the loudness targets a mix applies.
 *
 * The targets are the production's intent when it declares one, otherwise
 * `AutoMovieEngineEbuR128Loudness`. The dialogue target is the intent's
 * `dialogueLufs` when present, otherwise its `integratedLufs`. The limiter
 * ceiling is `maximumTruePeakDbtp` less `TRUE_PEAK_LIMITER.ceilingMarginDb`.
 *
 * @param intent The production's declared loudness intent, if any.
 * @returns The applied targets, their source, the dialogue target and the
 *   ceiling.
 * @throws When a declared intent misses a required value or has a negative
 *   tolerance, naming the field.
 */
export function resolveProductionLoudness(
  intent: IAutoMovieLoudnessIntent | undefined,
): Pick<
  IAutoMovieRenderedProductionSound.ILoudness,
  "intent" | "source" | "dialogueLufs" | "ceilingDbtp"
> {
  const applied: IAutoMovieLoudnessIntent = intent ?? {
    ...AutoMovieEngineEbuR128Loudness,
  };
  for (const field of [
    "integratedLufs",
    "toleranceLu",
    "maximumTruePeakDbtp",
    "dialogueLufs",
  ] as const) {
    const value: number | undefined = applied[field];
    if (
      (value !== undefined || field !== "dialogueLufs") &&
      (value === undefined || (field === "toleranceLu" && value < 0))
    )
      throw new Error(
        `The loudness intent's ${field} must be a${field === "toleranceLu" ? " nonnegative" : ""} number, not ${String(value)}.`,
      );
  }
  return {
    intent: { ...applied },
    source: intent === undefined ? "ebu-r128-default" : "declared",
    dialogueLufs: applied.dialogueLufs ?? applied.integratedLufs,
    ceilingDbtp:
      applied.maximumTruePeakDbtp - TRUE_PEAK_LIMITER.ceilingMarginDb,
  };
}
