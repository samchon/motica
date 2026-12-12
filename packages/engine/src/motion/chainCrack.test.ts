import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineMotionChain as Chain,
  type IAutoMovieEngineMotionChainCrack,
} from "../index";

const cord: IAutoMovieEngineMotionChainCrack = {
  length: 4,
  loopScale: 0.25,
  taper: { rootRadius: 0.02, tipRadius: 0.01 },
  release: { time: 2, speed: 2 },
};
const zero = { x: 0, y: 0, z: 0 };
const tolerance = 1e-12;

describe("AutoMovieEngineMotionChain.crack", () => {
  test("integrates the linear reciprocal speed and retains the named instants", () => {
    const plan = prepare(cord);
    assert.deepEqual(plan.instants, [
      { label: "release", time: 2 },
      { label: "crack", time: 3.5 },
    ]);
    assert.ok(nclose(plan.start, 2, tolerance));
    assert.ok(nclose(plan.end, 3.5, tolerance));
    for (const [time, arc, speed] of [[2, 0, 2], [2.875, 2, 8 / 3], [3.5, 4, 4]] as const) {
      assert.ok(nclose(plan.at(time).arc, arc, tolerance));
      assert.ok(nclose(plan.at(time).speed, speed, tolerance));
    }
    const uniform = prepare({ ...cord, taper: { rootRadius: 0.02, tipRadius: 0.02 } });
    assert.ok(nclose(uniform.end, 4, tolerance));
    assert.ok(nclose(uniform.at(3).arc, 2, tolerance));
    assert.ok(nclose(uniform.at(3).speed, 2, tolerance));
  });

  test("keeps a fixed material root and unit arc derivative when readings rewind", () => {
    const plan = prepare(cord);
    const crestTime = 2.875;
    const at = plan.at(crestTime);
    const crest = {
      x: 0,
      y: (1 - 1 / Math.cosh(8)) / 2,
      z: 2 - Math.tanh(8) / 2,
    };
    assert.ok(vclose(at.position(0), zero, tolerance));
    assert.ok(vclose(at.velocity(0), zero, tolerance));
    assert.ok(vclose(at.position(2), crest, tolerance));
    const left = at.position(1.8 - 1e-6);
    const right = at.position(1.8 + 1e-6);
    assert.ok(nclose(Math.hypot(right.y - left.y, right.z - left.z) / 2e-6, 1, 1e-8));
    assert.ok(vclose(plan.at(1).position(4), plan.at(2).position(4), tolerance));
    assert.ok(vclose(plan.at(1).velocity(4), zero, tolerance));
    assert.ok(vclose(plan.at(crestTime).position(2), crest, tolerance));
  });

  test("owns incoming tip velocity at the crack and holds the frame after it", () => {
    const plan = prepare(cord);
    const arrived = plan.at(3.5);
    assert.ok(
      vclose(arrived.velocity(4), {
        x: 0,
        y: (8 * Math.tanh(16)) / Math.cosh(16),
        z: 8 * (1 - 1 / Math.cosh(16) ** 2),
      }, tolerance),
    );
    assert.ok(vclose(plan.at(4).position(4), arrived.position(4), tolerance));
    assert.ok(vclose(plan.at(4).velocity(4), zero, tolerance));
  });

  test("reports the field preventing admission", () => {
    const cases = [
      [{ ...cord, length: 0 }, "length"],
      [{ ...cord, loopScale: 0 }, "loopScale"],
      [{ ...cord, taper: { ...cord.taper, rootRadius: 0 } }, "taper.rootRadius"],
      [{ ...cord, taper: { rootRadius: 0.01, tipRadius: 0.02 } }, "taper.tipRadius"],
      [{ ...cord, release: { ...cord.release, speed: 0 } }, "release.speed"],
      [{ ...cord, release: { ...cord.release, time: Number.MAX_VALUE } }, "release.time"],
    ] as const;
    for (const [props, axis] of cases) {
      const result = Chain.crack(props);
      assert.ok(!result.success);
      assert.equal(result.errors[0]!.axis, axis);
    }
  });
});

function prepare(
  cord: IAutoMovieEngineMotionChainCrack,
): IAutoMovieEngineMotionChainCrack.IPrepared {
  const built = Chain.crack(cord);
  assert.ok(built.success);
  return built.value;
}
