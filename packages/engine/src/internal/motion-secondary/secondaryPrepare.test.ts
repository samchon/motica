import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSecondaryChain, IAutoMovieTransform } from "@automovie/interface";

import { secondaryPrepare } from "./secondaryPrepare";

describe("secondaryPrepare", () => {
  const props: IAutoMovieSecondaryChain.IProps = {
    root: { x: 0, y: 0, z: 0 },
    joints: [{ tip: { x: 0, y: -1, z: 0 }, frequency: 2, damping: 0.3, gravity: 0, radius: 0 }],
    anchor: (t: number): IAutoMovieTransform => ({
      translation: { x: Math.sin(7 * t), y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    }),
    start: 0,
    end: 1,
  };
  const tip = (chain: IAutoMovieSecondaryChain.IProps, t: number) => {
    const result = secondaryPrepare(chain);
    assert.ok(result.success && result.value !== null);
    return result.value.sample(t).segments[0]!.tip;
  };

  test("spaces the carriage knots 1/240 s apart unless a step is given", () => {
    const t: number = 0.4013;
    assert.deepEqual(tip(props, t), tip({ ...props, step: 1 / 240 }, t));
    assert.notDeepEqual(tip(props, t), tip({ ...props, step: 0.25 }, t));
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification The public preparation path receives a moving anchor and a collider placed from that frame.
   * @evidence contracts/development/testing.md#independent-expectations The chain base is the supplied anchor's translation, and supplying that pose skips exactly one anchor call without changing the output.
   */
  test("places the chain and its colliders from one evaluated anchor", () => {
    const t: number = 0.412;
    const supplied: IAutoMovieTransform = props.anchor(t);
    let reads: number = 0;
    const colliderFrames: IAutoMovieTransform[] = [];
    const prepared = secondaryPrepare({
      ...props,
      anchor: (time): IAutoMovieTransform => {
        ++reads;
        return props.anchor(time);
      },
      colliders: (time, anchor): readonly IAutoMovieSecondaryChain.ICollider[] => {
        assert.equal(time, t);
        colliderFrames.push(anchor);
        return [{ type: "plane", point: anchor.translation, normal: { x: 0, y: 1, z: 0 } }];
      },
    });
    assert.ok(prepared.success && prepared.value !== null);
    const bakedReads: number = reads;
    const pose: IAutoMovieSecondaryChain.IPose = prepared.value.sample(t, supplied);
    assert.equal(reads, bakedReads);
    assert.equal(colliderFrames.length, 1);
    assert.equal(colliderFrames[0], supplied);
    assert.deepEqual(pose.segments[0]!.base, supplied.translation);
    assert.deepEqual(prepared.value.sample(t), pose);
    assert.equal(reads, bakedReads + 1);
    assert.equal(colliderFrames.length, 2);
  });

  test("passes the chain's refusals through", () => {
    const refused = secondaryPrepare({ ...props, step: -1 });
    if (refused.success) assert.fail("a negative step has no knot spacing");
    assert.equal(refused.value, null);
    assert.deepEqual(refused.errors.map(({ path, value, reason }) => ({ path, value, reason })), [
      { path: "$input.step", value: -1, reason: "the knot step must be positive" },
    ]);
  });
});
