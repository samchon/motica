import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { varyHumanCoordination } from "./varyHumanCoordination";

describe("varyHumanCoordination", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});

  test("refuses non-integer or non-positive segment counts and non-positive durations", () => {
    for (const [props, axis] of [
      [{ segments: 0, duration: 1 }, "segments"],
      [{ segments: 2.5, duration: 1 }, "segments"],
      [{ segments: 3, duration: 0 }, "duration"],
      [{ segments: 3, duration: -0.5 }, "duration"],
    ] as const) {
      assert.equal(readMotionFinding(varyHumanCoordination(context, props)).path, axis);
    }
  });

  test("distributes gains linearly from 1 down to 1 - frozen and delays linearly by i * lag * duration", () => {
    const out = requireMotionValue(varyHumanCoordination(context, {
      segments: 4,
      duration: 2,
      skill: motionActionContext.skill(0, "coord"),
    }));
    const frozen: number = out.uses[0]!.value;
    const lag: number = out.uses[1]!.value;
    const coupling: number = out.uses[2]!.value;
    assert.equal(out.coupling, coupling);
    assert.equal(out.gains.length, 4);
    assert.equal(out.delays.length, 4);
    for (let i: number = 0; i < 4; ++i) {
      assert.ok(Math.abs(out.gains[i]! - (1 - (frozen * i) / 3)) < 1e-12);
      assert.ok(Math.abs(out.delays[i]! - i * lag * 2) < 1e-12);
    }

    // Single segment keeps gain 1 and delay 0.
    const single = requireMotionValue(varyHumanCoordination(context, { segments: 1, duration: 1 }));
    assert.deepEqual(single.gains, [1]);
    assert.deepEqual(single.delays, [0]);
  });
});
