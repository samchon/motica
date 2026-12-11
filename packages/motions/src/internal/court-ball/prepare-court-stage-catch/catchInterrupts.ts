import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";

export function catchInterrupts(
  blend?: number,
): IAutoMovieMotionHumanPrepared["interrupts"] {
  const transition: { blend?: number } = blend === undefined ? {} : { blend };
  return defineHumanCuts({
    rows: [
      {
        target: "ballSport",
        window: { start: "secured", end: 1 },
        ...transition,
      },
      {
        target: "throwObject",
        window: { start: "secured", end: 1 },
        ...transition,
      },
      {
        target: "stand",
        window: { start: "secured", end: 1 },
        blend: "deliberate",
      },
      {
        target: "walk",
        window: { start: "secured", end: 1 },
        blend: "deliberate",
      },
    ],
  });
}
