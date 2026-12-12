import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import { readLeggedLeadRegions } from "./readLeggedLeadRegions";

function plan(legs: IAutoMovieMotionTrajectory.ILeg[]): IAutoMovieMotionTrajectory.IPlan {
  const planned = AutoMovieEngineMotionTrajectoryPlanner.plan({
    start: { x: 0, z: 0, heading: 0 },
    legs,
    cruise: 1,
    startSpeed: 1,
    endSpeed: 1,
  });
  assert.ok(planned.success, !planned.success ? planned.errors[0]!.reason : undefined);
  return planned.value;
}

describe("readLeggedLeadRegions", () => {
  test("bends a turn to the side of its angle, between straights", () => {
    const planned = plan([
      { kind: "straight", length: 4 },
      { kind: "turn", radius: 2, angle: 90 },
      { kind: "straight", length: 3 },
      { kind: "turn", radius: 2, angle: -90 },
    ]);
    const [, left, , right] = planned.legSpans;
    assert.deepEqual(readLeggedLeadRegions(planned), [
      { from: left!.from, to: left!.from + left!.span, side: "left" },
      { from: right!.from, to: right!.from + right!.span, side: "right" },
    ]);
  });

  test("merges touching stretches of one side, and keeps stretches a straight parts", () => {
    const planned = plan([
      { kind: "turn", radius: 2, angle: 45 },
      { kind: "turn", radius: 3, angle: 45 },
      { kind: "straight", length: 1 },
      { kind: "turn", radius: 2, angle: 30 },
    ]);
    const [first, second, , third] = planned.legSpans;
    assert.deepEqual(readLeggedLeadRegions(planned), [
      { from: first!.from, to: second!.from + second!.span, side: "left" },
      { from: third!.from, to: third!.from + third!.span, side: "left" },
    ]);
  });

  test("bends an easing clothoid to the larger of its end curvature and the one it starts from", () => {
    const planned = plan([
      { kind: "straight", length: 2 },
      // Into a right turn, then out of it back to straight: both bend right.
      { kind: "clothoid", length: 2, curvature: -0.5 },
      { kind: "turn", radius: 2, angle: -60 },
      { kind: "clothoid", length: 2, curvature: 0 },
      { kind: "straight", length: 2 },
    ]);
    const [, entry, , exit] = planned.legSpans;
    assert.deepEqual(readLeggedLeadRegions(planned), [
      { from: entry!.from, to: exit!.from + exit!.span, side: "right" },
    ]);
  });

  test("reads no stretch on a straight path", () => {
    assert.deepEqual(readLeggedLeadRegions(plan([{ kind: "straight", length: 5 }])), []);
  });
});
