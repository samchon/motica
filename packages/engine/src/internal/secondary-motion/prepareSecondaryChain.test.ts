import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSecondaryChain, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { prepareSecondaryChain } from "./prepareSecondaryChain";

describe("prepareSecondaryChain", () => {
  const still = (): IAutoMovieTransform => ({
    translation: { x: 0, y: 2, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  });
  const omega: number = 2 * Math.PI;
  const props: IAutoMovieSecondaryChain.IProps = {
    root: { x: 0, y: 0, z: 0 },
    joints: [
      { tip: { x: 1, y: 0, z: 0 }, frequency: 1, damping: 0.5, gravity: 9.8, radius: 0 },
      { tip: { x: 2, y: 0, z: 0 }, frequency: 1, damping: 0.5, gravity: 0, radius: 0 },
    ],
    anchor: still,
    start: 0,
    end: 1,
  };
  const sample = (chain: IAutoMovieSecondaryChain.IProps, step: number, t: number): IAutoMovieSecondaryChain.IPose => {
    const result = prepareSecondaryChain(chain, step);
    assert.ok(result.success);
    return result.value.sample(t);
  };

  test("hangs each segment at its length toward its carriage plus the settled sag", () => {
    for (const t of [-1, 0.4, 3]) {
      const [first, second] = sample(props, 0.1, t).segments;
      const sag: number = 9.8 / (omega * omega);
      assert.deepEqual(first!.base, { x: 0, y: 2, z: 0 });
      assert.ok(vclose(first!.tip, { x: 1 / Math.hypot(1, sag), y: 2 - sag / Math.hypot(1, sag), z: 0 }, 1e-12), `${t}`);
      assert.deepEqual(second!.base, first!.tip);
      const length: number = Math.hypot(second!.tip.x - second!.base.x, second!.tip.y - second!.base.y, second!.tip.z - second!.base.z);
      assert.ok(nclose(length, 1, 1e-14), `${t}`);
    }
  });

  test("swings each rest offset onto its displayed segment", () => {
    const [first] = sample(props, 0.1, 0.5).segments;
    const turned = AutoMovieEngineQuaternion.rotateVector(first!.swing, { x: 1, y: 0, z: 0 });
    assert.ok(vclose(turned, { x: first!.tip.x - first!.base.x, y: first!.tip.y - first!.base.y, z: first!.tip.z - first!.base.z }, 1e-12));
  });

  test("clears a collider placed under the hanging tip", () => {
    const [first] = sample({ ...props, colliders: () => [{ type: "plane", point: { x: 0, y: 2, z: 0 }, normal: { x: 0, y: 1, z: 0 } }] }, 0.1, 0.5).segments;
    assert.ok(first!.tip.y >= 2 - 1e-15);
    assert.ok(nclose(Math.hypot(first!.tip.x, first!.tip.y - 2), 1, 1e-14));
  });

  test("refuses an empty interval, a non-positive step and invalid joints", () => {
    const cases: [IAutoMovieSecondaryChain.IProps, number, string][] = [
      [{ ...props, end: 0 }, 0.1, "the interval must end after it starts"],
      [props, 0, "the knot step must be positive"],
      [{ ...props, joints: [{ ...props.joints[0]!, frequency: 0 }] }, 0.1, "joint 0 needs a positive natural frequency"],
      [{ ...props, joints: [props.joints[0]!, { ...props.joints[1]!, damping: -1 }] }, 0.1, "joint 1 needs a nonnegative damping ratio"],
      [{ ...props, joints: [{ ...props.joints[0]!, tip: { x: 0, y: 0, z: 0 } }] }, 0.1, "joint 0 needs a positive length"],
    ];
    for (const [chain, step, reason] of cases) {
      const result = prepareSecondaryChain(chain, step);
      if (result.success) assert.fail(reason);
      assert.deepEqual(result.errors.map((error) => error.reason), [reason]);
    }
  });

  test("collects interval, step and joint errors before reading the anchor", () => {
    const result = prepareSecondaryChain({
      ...props,
      end: props.start,
      anchor(): never { throw new Error("an invalid input has no anchor read"); },
      joints: [
        { ...props.joints[0]!, frequency: 0, tip: props.root },
        { ...props.joints[1]!, damping: -1 },
      ],
    }, 0);
    if (result.success) assert.fail("none of the invalid inputs is repaired implicitly");
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ path, kind, value }) => [path, kind, value]), [
      ["$input.end", "temporal", 0],
      ["$input.step", "range", 0],
      ["$input.joints[0].frequency", "range", 0],
      ["$input.joints[0].tip", "range", props.root],
      ["$input.joints[1].damping", "range", -1],
    ]);
    assert.equal("data" in result, false);
  });
});
