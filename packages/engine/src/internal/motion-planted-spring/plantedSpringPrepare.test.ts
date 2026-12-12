import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieEngineMotionPlantedSpring } from "../../motion/AutoMovieEngineMotionPlantedSpring";
import { plantedSpringPrepare } from "./plantedSpringPrepare";

const props: AutoMovieEngineMotionPlantedSpring.IProps = {
  radius: { forward: -1, up: 4 },
  velocity: { forward: 8, up: 0 },
  mass: 70,
  buckling: 1500,
  stiffness: 4000,
  gravity: 9.81,
  upright: 0,
};

describe("plantedSpringPrepare", (): void => {
  test("refuses a plant without an elevated end or with non-positive loads", (): void => {
    for (const change of [{ radius: { forward: 1, up: 0 } }, { mass: 0 }, { buckling: 0 }, { stiffness: 0 }, { gravity: -1 }]) {
      const input: AutoMovieEngineMotionPlantedSpring.IProps = { ...props, ...change };
      const outcome: AutoMovieEngineMotionPlantedSpring.Outcome = plantedSpringPrepare(input);
      assert.ok(!outcome.success);
      assert.equal(outcome.value, null);
      assert.equal(outcome.errors.length, 1);
      const finding: AutoMovieEngineMotionPlantedSpring.ICompressionError = outcome.errors[0]!;
      assert.equal(finding.domain, "constraint");
      assert.equal(finding.kind, "range");
      assert.equal(finding.severity, "error");
      assert.equal(finding.cause, "parameter");
      assert.equal(finding.path, "$input");
      assert.deepEqual(finding.value, input);
      assert.equal(finding.reason, "the plant needs an elevated end and positive mass, load and stiffness");
    }
  });
  test("releases on the unloaded length after compressing, with samples a step apart", (): void => {
    const plan: AutoMovieEngineMotionPlantedSpring.Outcome = plantedSpringPrepare(props);
    assert.ok(plan.success, plan.success ? "" : plan.errors[0]?.reason);
    if (!plan.success) return;
    const { samples, length, end, at }: AutoMovieEngineMotionPlantedSpring.ISwing = plan.value;
    assert.equal(length, Math.hypot(1, 4));
    const last: AutoMovieEngineMotionPlantedSpring.ISample = samples[samples.length - 1]!;
    assert.equal(last.time, end);
    assert.ok(Math.abs(Math.hypot(last.position.forward, last.position.up) - length) < 1e-9);
    for (let i: number = 1; i < samples.length - 1; ++i) assert.ok(Math.abs(samples[i]!.time - i * 0.01) < 1e-12);
    assert.ok(samples.slice(1, -1).some((s: AutoMovieEngineMotionPlantedSpring.ISample): boolean => Math.hypot(s.position.forward, s.position.up) < length));
    assert.equal(at(-1), samples[0]);
    assert.equal(at(end + 1), last);
  });
  test("removes the buckling loss from the speed along the strut at the plant", (): void => {
    const plan: AutoMovieEngineMotionPlantedSpring.Outcome = plantedSpringPrepare(props);
    if (!plan.success) return assert.fail(plan.errors[0]?.reason);
    const along: number = (8 * -1) / Math.hypot(1, 4);
    const lost: number = Math.min(0.5 * 70 * along * along, ((1500 * 1500) / (2 * 4000)) * (along / 8) ** 2);
    const kept: number = Math.sqrt(1 - lost / (0.5 * 70 * 64));
    assert.ok(Math.abs(plan.value.samples[0]!.velocity.forward - 8 * kept) < 1e-12);
  });
});
