import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieMotionLoop,
  IAutoMovieKeyframe,
  IAutoMovieMotion,
} from "@automovie/interface";

import { prepareNormalizeClipTime } from "../normalizeClipTime";
import { preparePlaybackTime } from "./preparePlaybackTime";
import { prepareReadMotion } from "./prepareReadMotion";

describe("preparePlaybackTime", () => {
  test("selects scalar native seconds at the exact clamped and looped boundaries", () => {
    const clamped = prepareNormalizeClipTime(4, "none");
    const repeat = prepareNormalizeClipTime(4, "repeat");
    const mirror = prepareNormalizeClipTime(4, "mirror");
    const before = 4 - 2 * Number.EPSILON;
    const after = 4 + 4 * Number.EPSILON;
    for (const [t, held, wrapped, reflected] of [
      [4, 4, 0, 4],
      [-1, 0, 3, 1],
      [before, before, before, before],
      [after, 4, 4 * Number.EPSILON, 4 - 4 * Number.EPSILON],
      [8, 4, 0, 0],
      [-0, 0, 0, 0],
      [Infinity, 4, NaN, NaN],
      [-Infinity, 0, NaN, NaN],
      [NaN, NaN, NaN, NaN],
      [4, 4, 0, 4],
    ] as const) {
      assert.equal(clamped(t), held);
      assert.equal(repeat(t), wrapped);
      assert.equal(mirror(t), reflected);
    }
    assert.equal(prepareNormalizeClipTime(-0, "mirror")(Infinity), 0);
    assert.equal(prepareNormalizeClipTime(-2, "repeat")(NaN), 0);
  });

  test("shares arithmetic and admission with native metadata at extreme seconds", () => {
    const loops: readonly AutoMovieMotionLoop[] = ["none", "repeat", "mirror"];
    const largest = Number.MAX_VALUE;
    const durations = [0, 0.1, Number.MIN_VALUE, largest / 2, largest, Infinity, NaN];
    for (const duration of durations) {
      for (const loop of loops) {
        const full = preparePlaybackTime({
          source: { start: 0, end: Math.max(0, duration) },
          placement: { offset: 0, scale: 1 },
          parent: { start: -Infinity, end: Infinity },
          loop: duration > 0 ? loop : "none",
        });
        if (!full.success) {
          assert.throws(() => prepareNormalizeClipTime(duration, loop), {
            message: full.errors.map(({ fix }) => fix).join(" "),
          });
          continue;
        }
        assert.ok(full.value);
        const read = full.value("after");
        const scalar = prepareNormalizeClipTime(duration, loop);
        for (const t of [
          duration,
          -duration,
          1.25,
          largest,
          -largest,
          duration / 2,
          -duration / 2,
          0,
          -0,
          Infinity,
          -Infinity,
          NaN,
          duration,
        ])
          assert.equal(scalar(t), read(t).time);
      }
    }
  });

  test("reuses full clock seams and returns independent interior records", () => {
    const full = preparePlaybackTime({
      source: { start: 0, end: 4 },
      placement: { offset: 10, scale: -2 },
      parent: { start: 3, end: 18 },
      loop: "repeat",
    });
    assert.ok(full.success && full.value !== null);
    const read = full.value("after");
    const first = read(14);
    assert.deepEqual(first, { time: 2, side: "before", rate: -0.5 });
    assert.deepEqual(read(18), { time: 0, side: "after", rate: 0 });
    assert.equal(read(10), read(10));
    assert.notEqual(first, read(14));
    assert.deepEqual(first, { time: 2, side: "before", rate: -0.5 });
  });
});

describe("prepareReadMotion", () => {
  test("reads the native duration once and does not reread the admitted clock", () => {
    let durations = 0;
    let loops = 0;
    const key = (time: number): IAutoMovieKeyframe => ({
      time,
      easing: "linear",
      bezier: null,
      expression: null,
      pose: { skeleton: "clock", joints: [], root: null },
    });
    const motion: IAutoMovieMotion = {
      id: "clock",
      skeleton: "clock",
      get duration(): number {
        ++durations;
        return 2;
      },
      get loop(): AutoMovieMotionLoop {
        ++loops;
        return "repeat";
      },
      keyframes: [key(0), key(1), key(2)],
    };
    const read = prepareReadMotion(
      motion,
      (frame) => frame.time,
      (lo, hi) => (u) => lo.time + (hi.time - lo.time) * u,
    );
    const afterBinding = { durations, loops };
    for (const [t, expected] of [
      [1.25, 1.25],
      [2, 0],
      [-0.75, 1.25],
      [2.25, 0.25],
      [-0, 0],
      [1.25, 1.25],
    ] as const)
      assert.equal(read(t), expected);
    assert.deepEqual({ durations, loops }, afterBinding);
    assert.deepEqual(afterBinding, { durations: 1, loops: 1 });

    const single: IAutoMovieMotion = {
      id: motion.id,
      skeleton: motion.skeleton,
      duration: 0,
      get loop(): never {
        return assert.fail("the point source does not use a loop");
      },
      keyframes: [key(0)],
    };
    const hold = prepareReadMotion(
      single,
      (frame) => frame.time,
      () => assert.fail("the point source has no segment"),
    );
    assert.equal(hold(Infinity), 0);
    assert.equal(hold(NaN), 0);
  });
});
