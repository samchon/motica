import type { ILandingFilm } from "./ILandingFilm";

/**
 * The one scene the landing page follows from its brief to its frames. Its
 * motion is a scene record the build bakes, so the figures that play beside
 * the screenplay are that record's computed take; the brief, the screenplay
 * and the code are what a production would hold for it, written in the
 * scaffold's formats, and each beat names the actions of the take it
 * covers.
 */
export const LANDING_FILM: ILandingFilm = {
  scene: "kickboxing-round",
  view: "side",
  cast: { red: "Ren", blu: "Kai" },
  file: "docs/body/screenplay/round/010-round-one.md",
  heading: "The round",
  section: { anchor: "s01", title: "Round one" },
  beats: [
    {
      anchor: "s01-b01",
      title: "Feeling out",
      text: "They circle at kicking range. Kai's jab falls short as Ren leans off it; Ren steps in and feints.",
      cites: ["ren.md#stance", "kai.md#guard"],
      spans: { red: [0, 4], blu: [0, 3] },
    },
    {
      anchor: "s01-b02",
      title: "Ren's combination",
      text: "Jab, cross, lead hook, then the low kick. Kai takes each on his guard and gives no ground.",
      cites: ["ren.md#temper", "kai.md#guard"],
      spans: { red: [5, 8], blu: [4, 6] },
    },
    {
      anchor: "s01-b03",
      title: "Kai answers",
      text: "Kai's cross lands on Ren's guard and his switch kick on Ren's braced right thigh. Ren's rear hook lands on Kai's guard.",
      cites: ["kai.md#guard", "ren.md#temper"],
      spans: { red: [9, 12], blu: [7, 9] },
    },
    {
      anchor: "s01-b04",
      title: "The teep",
      text: "Kai's teep lands on Ren's body. Ren flinches and walks straight back in.",
      cites: ["kai.md#guard", "gym.md#ring"],
      spans: { red: [13, 14], blu: [10, 10] },
    },
    {
      anchor: "s01-b05",
      title: "The finish",
      text: "Ren feints the jab, digs a lead hook into Kai's liver, and the head kick puts him down. Ren raises his arms.",
      cites: ["ren.md#temper", "ren.md#stance"],
      spans: { red: [15, 18], blu: [11, 13] },
    },
  ],
  brief: {
    file: "docs/body/brief/cast/ren.md",
    text: [
      "# Ren",
      "",
      "## Stance {#stance}",
      "",
      "Orthodox. Leads with the left hand and kicks off the rear leg.",
      "",
      "## Temper {#temper}",
      "",
      "Presses forward and takes a hit to land one.",
    ],
  },
  decisions: ["ren.md#stance", "ren.md#temper", "kai.md#guard", "gym.md#ring"],
  modules: [
    {
      file: "src/composition/scenes/round/010-round-one/firstExchange.ts",
      beats: ["s01-b01", "s01-b02"],
    },
    {
      file: "src/composition/scenes/round/010-round-one/secondExchange.ts",
      beats: ["s01-b03", "s01-b04", "s01-b05"],
    },
  ],
  record: [
    "### Feeling out {#s01-b01}",
    "- Cast: [Ren](../../brief/cast/ren.md#stance), [Kai](../../brief/cast/kai.md#guard)",
    "- Intent: both find the range at kicking distance; neither commits.",
    "- Outcome: Kai's jab falls short as Ren leans off it; Ren steps in and feints.",
    "- Camera: side, full shot, both fighters in frame.",
  ],
  marked: ['"kr-counter"', '"liver"', '"templeLeft"', '"knockdown"'],
  answer: {
    file: "docs/evidence/construction/units/screenplay/round/010-round-one.md",
    text: [
      "# docs/body/screenplay/round/010-round-one.md#s01-b02",
      "",
      "## @evidence contracts/story/principles/screenplay.md#beat-decisions",
      "",
      "The beat decides its intent and outcome: Ren commits to the whole combination, and Kai takes every strike of it on his guard.",
      "",
      "## @evidence brief/cast/ren.md#temper",
      "",
      "Ren follows the feint with all four strikes into Kai's guard, as his temper decides.",
      "",
      "## @evidence brief/cast/kai.md#guard",
      "",
      "Kai keeps his guard up through each strike and gives no ground, as his guard decides.",
    ],
  },
  report: {
    failing: [
      "$ pnpm run evidence",
      "…",
      "Coverage: 41/42 units covered, 1 missing.",
      "Diagnostics: 1 errors, 0 warnings.",
      "",
      "ERROR [graph-missing-acknowledgement] …",
      "…",
      "Missing acknowledgement for",
      "'docs/body/screenplay/round/010-round-one.md#s01-b05'.",
    ],
    passing: [
      "$ pnpm run evidence",
      "…",
      "Coverage: 42/42 units covered, 0 missing.",
      "Diagnostics: 0 errors, 0 warnings.",
    ],
  },
};
