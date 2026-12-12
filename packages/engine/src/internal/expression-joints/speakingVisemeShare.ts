import type {
  AutoMovieViseme,
  IAutoMovieHumanVisemeWeights,
} from "@automovie/interface";

/**
 * How much of a mouth speaks: the summed weight of every viseme but `sil`,
 * clamped to `[0, 1]`. Dialogue visemes blend to one, so the share is
 * `1 - sil`: 0 outside every line (`{ sil: 1 }`), 1 inside a held viseme,
 * and it moves continuously through each line's onset and release.
 *
 * Basis: Own. The visemes take over the joints and targets they own by this
 * share, so speech never cuts the authored jaw in one frame.
 *
 * @param visemes The viseme weights, or `undefined` outside speech.
 * @returns The speaking share in `[0, 1]`.
 */
export function speakingVisemeShare(
  visemes: IAutoMovieHumanVisemeWeights | undefined,
): number {
  if (visemes === undefined) return 0;
  let share: number = 0;
  for (const [viseme, weight] of Object.entries(visemes) as [
    AutoMovieViseme,
    number | undefined,
  ][])
    if (viseme !== "sil") share += Math.max(0, weight ?? 0);
  return Math.min(1, share);
}
