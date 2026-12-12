import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionManner,
  IAutoMovieRandom,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { MOTION_MANNER_NEUTRAL } from "./MOTION_MANNER_NEUTRAL";
import { readMotionManner } from "./readMotionManner";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** A stream that draws the middle of every bound, which offsets nothing. */
const MIDDLE: IAutoMovieRandom = {
  seed: "middle",
  uint32: (): number => 2 ** 31,
  block: (): [number, number, number, number] => [2 ** 31, 2 ** 31, 2 ** 31, 2 ** 31],
  float: (): number => 0.5,
  stream: (): IAutoMovieRandom => MIDDLE,
};

/** An action at a time scale whose streams record their channels. */
async function context(
  tempo: number | undefined,
  channels: string[] = [],
): Promise<IAutoMovieMotionHumanActionContext> {
  const base: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"),
    {},
  );
  return {
    ...base,
    tempo,
    random: (channel: string): IAutoMovieRandom => {
      channels.push(channel);
      return MIDDLE;
    },
  };
}

test("leaves an action without a manner or a time scale as it is, drawing nothing", async () => {
  const channels: string[] = [];
  assert.equal(requireMotionValue(readMotionManner(await context(undefined, channels), undefined)), MOTION_MANNER_NEUTRAL);
  assert.equal(requireMotionValue(readMotionManner(await context(1, channels), undefined)), MOTION_MANNER_NEUTRAL);
  assert.deepEqual(channels, []);
});

test("draws a manner from the action's manner channel", async () => {
  const channels: string[] = [];
  requireMotionValue(readMotionManner(await context(undefined, channels), { variation: 1 }));
  assert.deepEqual(channels, ["manner"]);
});

test("slows the moving spans by the action's time scale and keeps the holds' seconds", async () => {
  const scaled: IAutoMovieMotionManner.IModifiers = requireMotionValue(readMotionManner(await context(2), { pace: 2 }));
  // Pace 2 halves both; the time scale doubles the moving tempo back.
  assert.deepEqual([scaled.tempo, scaled.hold], [1, 0.5]);
  const neutral: IAutoMovieMotionManner.IModifiers = requireMotionValue(readMotionManner(await context(3), undefined));
  assert.deepEqual([neutral.tempo, neutral.hold], [3, 1]);
});
