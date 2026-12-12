import type { AutoMovieViseme } from "@automovie/interface";

/** Meta's visemes but `sil`, in Meta's order. */
export const HUMAN_SPOKEN_VISEMES: readonly Exclude<AutoMovieViseme, "sil">[] = [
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
];
