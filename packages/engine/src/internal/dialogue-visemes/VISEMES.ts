import type { AutoMovieViseme } from "@automovie/interface";

/**
 * The 15 visemes of ISO/IEC 14496-2 Annex C under Meta's names, silence first.
 *
 * Reference: Meta, Oculus Lipsync viseme reference
 * (`docs/sources/meta-ovrlipsync-visemes.md` in `@automovie/human`).
 */
export const VISEMES: ReadonlySet<AutoMovieViseme> = new Set<AutoMovieViseme>([
  "sil",
  "PP",
  "FF",
  "TH",
  "DD",
  "kk",
  "CH",
  "SS",
  "nn",
  "RR",
  "aa",
  "E",
  "I",
  "O",
  "U",
]);
