import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";

export const INTERRUPTS: ReturnType<typeof defineHumanCuts> =
  defineHumanCuts({
    rows: [
      {
        target: "kick",
        window: { start: 0, end: "chamber" },
        kind: "redirect",
        entry: 0,
      },
      // The kicking leg recoils while the opponent's next strike is read: a
      // defence takes over from the impact.
      { target: "defend", window: { start: "impact", end: 1 }, blend: 0.1 },
    ],
  });
