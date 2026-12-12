import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { HUMAN_VARIATION_FREE } from "./HUMAN_VARIATION_FREE";
import { varyHumanTransport } from "./varyHumanTransport";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("varyHumanTransport", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});

  test("refuses negative transport distances", () => {
    assert.equal(readMotionFinding(varyHumanTransport(context, { distance: -0.2, target: 0.1 })).path, "distance");
  });

  test("evaluates Fitts' law at the unconstrained transport width with zero scatter", () => {
    const result = requireMotionValue(varyHumanTransport(context, { distance: 0.6, target: 0.01 }));
    assert.equal(result.scatter, 0);
    const a: number = result.uses[0]!.value;
    const b: number = result.uses[1]!.value;
    const expected: number = a + b * Math.log2(0.6 / HUMAN_VARIATION_FREE + 1);
    assert.ok(Math.abs(result.duration - expected) < 1e-12);
  });
});
