import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieMotionLoop, AutoMovieMotionSampleSide } from "@automovie/interface";

import { preparePlaybackClock } from "./preparePlaybackClock";

const project = (time: number, side: AutoMovieMotionSampleSide, rate: number | undefined): string =>
  `${time} ${side} ${rate}`;
const UNBOUNDED = { start: -Infinity, end: Infinity } as const;

function clock(
  source: { start: number; end: number },
  offset: number,
  scale: number,
  loop: AutoMovieMotionLoop,
  parent: { start: number; end: number } = UNBOUNDED,
) {
  return preparePlaybackClock({ source, placement: { offset, scale }, loop, parent }, project);
}

describe("preparePlaybackClock", () => {
  test("binds an unlooped clip placed by offset and scale", () => {
    const result = clock({ start: 0, end: 4 }, 10, 2, "none");
    assert.ok(result.success && result.value !== null);
    assert.equal(result.value.pointSource, false);
    assert.equal(result.value.pointSide, "after");
    assert.deepEqual([result.value.open, result.value.close], [-Infinity, Infinity]);
    assert.equal(result.value.bind("after")(14), "2 after 0.5");
  });

  test("binds a periodic clip on its legs", () => {
    const result = clock({ start: 0, end: 2 }, 0, 1, "repeat");
    assert.ok(result.success && result.value !== null);
    assert.equal(result.value.bind("after")(3), "1 after 1");
    assert.equal(result.value.bind("after")(2), "0 after 1");
  });

  test("marks a source of one instant as a point", () => {
    const result = clock({ start: 1, end: 1 }, 0, 1, "none");
    assert.ok(result.success && result.value !== null);
    assert.equal(result.value.pointSource, true);
    assert.equal(result.value.bind("after")(7), "1 both 0");
  });

  test("refuses each infeasible clock on its own axis", () => {
    for (const [result, type, axis, fix] of [
      [clock({ start: 2, end: 1 }, 0, 1, "none"), "interval", "source.end", "Order the source interval."],
      [clock({ start: 0, end: 1 }, 0, 1, "none", { start: 2, end: 1 }), "interval", "parent.end", "Order the parent window."],
      [clock({ start: 0, end: 1 }, 0, 0, "none"), "scale", "placement.scale", "Use an invertible scale with a representable rate."],
      [clock({ start: 0, end: 1 }, Infinity, 1, "none"), "scale", "placement.offset", "Use a finite placement offset."],
      [
        clock({ start: 0, end: 1 }, 0, 1, "repeat", { start: Infinity, end: Infinity }),
        "interval",
        "parent.start",
        "Use a finite parent second for a periodic point.",
      ],
      [clock({ start: 0, end: Infinity }, 0, 1, "mirror"), "loop", "source", "Use a positive source leg with distinct projected seams."],
    ] as const) {
      assert.ok(!result.success, axis);
      assert.equal(result.value, null);
      assert.deepEqual(
        result.errors.map(({ cause, path, fix: repair }) => [cause, path, repair]),
        [[type, `$input.${axis}`, fix]],
      );
    }
  });
});
