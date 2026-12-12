import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import { onwardQuadrupedHoofTrack } from "./onwardQuadrupedHoofTrack";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function plan(endSpeed: number): AutoMovieArchetypeTrajectory.IPlan {
  return requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", {
    start: { x: 1, z: 2, heading: 30 },
    legs: [{ kind: "straight", length: 12 }],
    cruise: 3,
    startSpeed: 3,
    endSpeed,
    deceleration: 2,
  }));
}

describe("onwardQuadrupedHoofTrack", (): void => {
  test("reads the plan itself up to its end", (): void => {
    const running: AutoMovieArchetypeTrajectory.IPlan = plan(3);
    for (const t of [0, 1.5, running.end]) assert.deepEqual(onwardQuadrupedHoofTrack(running, t), running.at(t));
  });

  test("runs on past the end at the final speed along the final heading", (): void => {
    const running: AutoMovieArchetypeTrajectory.IPlan = plan(3);
    const last: AutoMovieArchetypeTrajectory.IState = running.at(running.end);
    const onward: AutoMovieArchetypeTrajectory.IState = onwardQuadrupedHoofTrack(running, running.end + 2);
    assert.ok(Math.abs(onward.distance - last.distance - 6) < 1e-9, String(onward.distance));
    assert.ok(Math.abs(onward.progress - last.progress - 6) < 1e-9, String(onward.progress));
    assert.deepEqual(onward.placement.rotation, last.placement.rotation);
    const ahead = AutoMovieArchetypeFrame.point(last.placement, { x: 0, y: 0, z: 6 });
    for (const axis of ["x", "y", "z"] as const)
      assert.ok(Math.abs(onward.placement.translation[axis] - ahead[axis]) < 1e-12, axis);
  });

  test("stays where a halting plan stopped", (): void => {
    const halting: AutoMovieArchetypeTrajectory.IPlan = plan(0);
    assert.deepEqual(onwardQuadrupedHoofTrack(halting, halting.end + 2), halting.at(halting.end));
  });
});
