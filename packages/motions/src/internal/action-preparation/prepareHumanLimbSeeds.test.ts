import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import type { IHumanFitted } from "./IHumanFitted";
import { humanLegSeedTimes } from "./humanLegSeedTimes";
import { prepareHumanLimbSeeds } from "./prepareHumanLimbSeeds";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** The act lasts 2 s, with an event at 0.7 s between grid seconds. */
const END: number = 2;

let context: IAutoMovieMotionHumanActionContext;
beforeAll(async (): Promise<void> => {
  context = motionActionContext(await humanFixtureBody("m-average"), {});
});

/** A still act at the entry posture that records every second its posture is read at. */
function act(reads: number[]): IHumanFitted {
  const posture: IAutoMovieMotionHumanPosture = context.entry.posture;
  return {
    body: context.body,
    entry: context.entry.pose,
    end: END,
    events: [{ time: 0.7, name: "mark" }],
    contacts: [],
    posture: (t: number): IAutoMovieMotionHumanPosture => {
      reads.push(t);
      return posture;
    },
  };
}

test("reads the act's posture once per second, the leg grid shared with the arm swivels", () => {
  const reads: number[] = [];
  requireMotionValue(prepareHumanLimbSeeds(act(reads)));
  // Every grid second is read, and no second is read twice.
  const grid: readonly number[] = humanLegSeedTimes(END);
  for (const time of grid) assert.ok(reads.includes(time), `grid second ${time} unread`);
  assert.equal(new Set(reads).size, reads.length, `${reads}`);
});

test("closes seeds at any second without reading the posture again", () => {
  const reads: number[] = [];
  const { near } = requireMotionValue(prepareHumanLimbSeeds(act(reads)));
  const prepared: number = reads.length;
  for (const t of [-1, 0, 0.7, 1.25, END, END + 1]) near(t);
  assert.equal(reads.length, prepared);
});
