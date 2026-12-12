import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { humanStrokeClock } from "./humanStrokeClock";
import type { IHumanStrokeClock } from "./IHumanStrokeClock";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("humanStrokeClock", () => {
  test("partitions [start, end] monotonically across count cycles and bounds varied amplitudes within (0, 1]", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {}, { seed: "stroke-clock" });

    const clock: IHumanStrokeClock = requireMotionValue(humanStrokeClock(ctx, {
      count: 3,
      start: 0.5,
      end: 2.3,
      envelope: "sine2",
    }));
    assert.equal(clock.bounds.length, 4);
    assert.equal(clock.bounds[0], 0.5);
    assert.equal(clock.bounds[3], 2.3);
    for (let i = 1; i < clock.bounds.length; ++i) {
      assert.ok(clock.bounds[i]! > clock.bounds[i - 1]!);
    }
    assert.equal(clock.amplitudes.length, 3);
    assert.equal(clock.variations.length, 6);
    // Under sine2 envelope, middle cycle (n = 1, sin^2(pi/2) = 1) exceeds end cycles (sin^2(pi/6) = 0.25).
    assert.ok(clock.amplitudes[1]! > clock.amplitudes[0]!);
    assert.ok(clock.amplitudes.every((a) => a > 0 && a <= 1));
    assert.ok(nclose(clock.bounds.at(-1)! - clock.bounds[0]!, 1.8, 1e-12));

    assert.equal(readMotionFinding(humanStrokeClock(ctx, { count: 0, start: 0, end: 1 })).axis, "count");
    assert.equal(readMotionFinding(humanStrokeClock(ctx, { count: 2, start: 1, end: 1 })).axis, "until");
  });
});
