import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanTypeText,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { ITypingTiming } from "./type-text-timing/ITypingTiming";
import { typeTextTiming } from "./typeTextTiming";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("typeTextTiming", () => {
  test("produces strictly increasing key press times and adds pauseAfter duration to the named key without shifting earlier keys", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const baseParams: IAutoMovieMotionHumanTypeText.IParams = {
      keyboard: "keyboard",
      text: "abcd",
    };
    const plain: ITypingTiming = requireMotionValue(typeTextTiming(
      motionActionContext(body, baseParams, { seed: "type-unit" }),
      4,
    ));
    const paused: ITypingTiming = requireMotionValue(typeTextTiming(
      motionActionContext(
        body,
        { ...baseParams, pauseAfter: { key: 2, duration: 0.5 } },
        { seed: "type-unit" },
      ),
      4,
    ));

    assert.equal(plain.times.length, 4);
    for (let i: number = 1; i < plain.times.length; ++i)
      assert.ok(plain.times[i]! > plain.times[i - 1]!);

    // Keys 1 and 2 start at identical times; keys 3 and 4 and total duration shift by +0.5 s.
    assert.ok(nclose(paused.times[0]!, plain.times[0]!, 1e-12));
    assert.ok(nclose(paused.times[1]!, plain.times[1]!, 1e-12));
    assert.ok(nclose(paused.times[2]! - plain.times[2]!, 0.5, 1e-12));
    assert.ok(nclose(paused.times[3]! - plain.times[3]!, 0.5, 1e-12));
    assert.ok(nclose(paused.duration - plain.duration, 0.5, 1e-12));
  });

  test("refuses out-of-range, non-integer, or negative pauseAfter specifications", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    for (const [pauseAfter, axis] of [
      [{ key: 0, duration: 0.2 }, "pauseAfter.key"],
      [{ key: 4, duration: 0.2 }, "pauseAfter.key"],
      [{ key: 1.5, duration: 0.2 }, "pauseAfter.key"],
      [{ key: 2, duration: -0.1 }, "pauseAfter.seconds"],
    ] as const) {
      const declined: ReturnType<typeof typeTextTiming> = typeTextTiming(
        motionActionContext(body, { keyboard: "keyboard", text: "abcd", pauseAfter }),
        4,
      );
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(declined);
      assert.deepEqual([finding.kind, finding.axis, declined.value], ["parameter", axis, null]);
    }
  });
});
