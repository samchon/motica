import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionPath } from "@automovie/engine";

import type { AutoMovieMotionInvertebrate } from "../../../legged/AutoMovieMotionInvertebrate";
import { myriapodTravel } from "./myriapodTravel";

const PAIRS = [
  { left: "l1", right: "r1" },
  { left: "l2", right: "r2" },
  { left: "l3", right: "r3" },
  { left: "l4", right: "r4" },
];

describe("myriapodTravel", () => {
  test("steps every segment's pairs as one wave, front to rear", () => {
    for (const [segments, gait, expected] of [
      // A centipede: one pair a segment, each side opposite.
      [
        [[], [PAIRS[0]!], [PAIRS[1]!]],
        { lag: 0.875 },
        [["l1", 0.875], ["r1", 0.375], ["l2", 0], ["r2", 0.5]],
      ],
      // A millipede: two pairs a segment, both sides together.
      [
        [[], [PAIRS[0]!, PAIRS[1]!], [PAIRS[2]!, PAIRS[3]!]],
        { lag: 0.125, opposition: 0 },
        [["l1", 0.375], ["r1", 0.375], ["l2", 0.25], ["r2", 0.25], ["l3", 0.125], ["r3", 0.125], ["l4", 0], ["r4", 0]],
      ],
    ] as const) {
      const result = myriapodTravel(travel(() => 0.5, segments, gait));
      assert.ok(result.success);
      const feet = result.value.stride.footfalls(3);
      assert.deepEqual(feet.map(({ effector, touchdown }) => [effector, touchdown]), expected);
      assert.ok(feet.every(({ duty }) => duty === 0.75));
      assert.equal(result.value.stride.when(4), 3);
    }
  });

  test("lays one frame a segment along the path from the head's reading, read only when sampled", () => {
    let reads: number = 0;
    const result = myriapodTravel(
      travel(
        (time: number): number => {
          ++reads;
          return 0.5 + (time - 2) / 8;
        },
        [[], [PAIRS[0]!], [PAIRS[1]!]],
        { lag: 0.875 },
      ),
    );
    assert.ok(result.success);
    assert.equal(reads, 0);
    const frames = result.value.body.at(3);
    assert.equal(frames.length, 3);
    // The head stands 5/8 m along the straight path at 3 s.
    const { x, y, z } = frames[0]!.position;
    assert.ok(Math.hypot(x, y, z - 0.625) <= 1e-12);
    result.value.body.at(2);
    assert.deepEqual(result.value.body.at(3), frames);
  });

  test("returns the chain's refusal of its span and the gait's of its duty", () => {
    const base = travel(() => 0.5, [[], [PAIRS[0]!], [PAIRS[1]!]], { lag: 0.875 });
    const short = myriapodTravel({ ...base, segments: [{ link: "long", length: 1.125, pairs: [] }] });
    assert.ok(!short.success);
    const span = short.errors.find(({ cause }) => cause === "length");
    assert.ok(span?.feasible?.kind === "range");
    assert.equal(span.axis, "path");
    assert.equal(span.feasible.minimum, 1.125);
    assert.ok(short.errors.some(({ path }) => path === "$input.segments"));
    assert.equal(short.value, null);
    const duty = myriapodTravel({ ...base, stride: { ...base.stride, duty: 0 } });
    assert.ok(!duty.success);
    assert.deepEqual(duty.errors.map(({ cause, path }) => [cause, path]), [["duty", "$input.stride.duty"]]);
    assert.ok(duty.value !== null && duty.value.body !== null);
    assert.equal(duty.value.stride, null);
    assert.equal(duty.value.body.at(2).length, base.segments.length);
  });
});

/** Three eighth-metre segments on a metre-long straight path, stepping four strides a second from 2 to 4 s. */
function travel(
  head: AutoMovieMotionInvertebrate.IMyriapodTravel["head"],
  pairs: readonly AutoMovieMotionInvertebrate.ISegment["pairs"][],
  gait: { lag: number; opposition?: number },
): AutoMovieMotionInvertebrate.IMyriapodTravel {
  const path = AutoMovieEngineMotionPath.prepare({
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
    ],
    join: "straight",
  });
  assert.ok(path.success);
  return {
    path: path.value,
    head,
    segments: ["head", "front", "rear"].map((link: string, i: number) => ({
      link,
      length: 0.125,
      pairs: pairs[i]!,
    })),
    stride: { start: 2, end: 4, frequency: 4, duty: 0.75, ...gait },
  };
}
