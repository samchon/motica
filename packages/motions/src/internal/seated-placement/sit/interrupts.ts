import type { IAutoMovieMotionHumanActionLaw } from "@automovie/interface";

import { AutoMovieMotionHumanCut } from "../../../authoring/AutoMovieMotionHumanCut";

/** A seated support takes over at commit, after which rising leaves it. */
export const interrupts: IAutoMovieMotionHumanActionLaw["interrupts"] = {
  stand: [
    {
      window: { start: 0, end: "commit" },
      kind: "inertialize",
      entry: 0,
      blend: AutoMovieMotionHumanCut.blend("deliberate"),
    },
  ],
  rise: [
    {
      window: { start: "seatContact", end: 1 },
      kind: "inertialize",
      entry: 0,
      blend: AutoMovieMotionHumanCut.blend("deliberate"),
    },
  ],
  shift: [
    { window: { start: "seated", end: 1 }, kind: "inertialize", entry: 0 },
  ],
  any: [
    { window: { start: "seated", end: 1 }, kind: "inertialize", entry: 0 },
  ],
};
