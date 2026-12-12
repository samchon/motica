import type { IAutoMovieHumanTonguePose } from "@automovie/interface";

/**
 * The poses of the tongue matrix (#5090): the resting tongue, then each tongue
 * pose field alone at 1 and at -1, `press` at 1 only.
 */
export const HUMAN_CAPTURE_TONGUE_POSES: readonly {
  readonly name: string;
  readonly tongue: IAutoMovieHumanTonguePose;
}[] = [
  { name: "rest", tongue: {} },
  ...(
    [
      "protrusion",
      "height",
      "lateral",
      "tipElevation",
      "tipLateral",
      "curl",
      "roll",
      "width",
    ] as const
  ).flatMap((field: keyof IAutoMovieHumanTonguePose) => [
    { name: `${field}+1`, tongue: { [field]: 1 } },
    { name: `${field}-1`, tongue: { [field]: -1 } },
  ]),
  { name: "press+1", tongue: { press: 1 } },
];
