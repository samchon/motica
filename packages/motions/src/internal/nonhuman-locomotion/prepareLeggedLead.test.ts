import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import { prepareLeggedLead } from "./prepareLeggedLead";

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

describe("prepareLeggedLead", () => {
  test("takes the left lead on a path without a turn", () => {
    const lead = prepareLeggedLead(plan([{ kind: "straight", length: 5 }]));
    for (const distance of [0, 2.5, 5]) assert.equal(lead(distance), "left");
  });

  test("leads on the inside of the turn it is in or comes to", () => {
    const planned = plan([
      { kind: "straight", length: 4 },
      { kind: "turn", radius: 2, angle: -90 },
      { kind: "straight", length: 3 },
    ]);
    const lead = prepareLeggedLead(planned);
    const turn = planned.legSpans[1]!;
    for (const distance of [0, 3.99, turn.from, turn.from + turn.span / 2, turn.from + turn.span, 100])
      assert.equal(lead(distance), "right", `at ${distance}`);
  });

  test("changes lead at the middle of the straight between turns of opposite sides", () => {
    const planned = plan([
      { kind: "turn", radius: 2, angle: 90 },
      { kind: "straight", length: 3 },
      { kind: "turn", radius: 2, angle: -90 },
    ]);
    const lead = prepareLeggedLead(planned);
    const [left, , right] = planned.legSpans;
    const middle: number = (left!.from + left!.span + right!.from) / 2;
    assert.equal(lead(left!.from + left!.span), "left");
    assert.equal(lead(middle - 1e-9), "left");
    assert.equal(lead(middle), "right");
    assert.equal(lead(right!.from), "right");
  });

  test("keeps the lead along a straight between turns of one side", () => {
    const planned = plan([
      { kind: "turn", radius: 2, angle: 90 },
      { kind: "straight", length: 3 },
      { kind: "turn", radius: 2, angle: 90 },
    ]);
    const lead = prepareLeggedLead(planned);
    for (let distance: number = 0; distance <= 10; distance += 0.25)
      assert.equal(lead(distance), "left");
  });
});
