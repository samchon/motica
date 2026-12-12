import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeEquineTeamPlan } from "../../animals/AutoMovieArchetypeEquineTeamPlan";
import { EquineTeamTrajectory } from "./EquineTeamTrajectory";

describe("EquineTeamTrajectory", (): void => {
  const base: AutoMovieArchetypeEquineTeamPlan.IParams = {
    hitch: "pair",
    spacing: 1.4,
    length: 3.2,
    start: { x: 0, z: 0, heading: 0 },
    cruise: 4,
    rate: 1,
    gait: "trot",
    trace: 1.5,
    stop: false,
    legs: [
      { kind: "straight", length: 20 },
      { kind: "turn", radius: 10, angle: 90 },
      { kind: "straight", length: 20 },
    ],
  };

  test("offsets start, shortens and lengthens end straights, and scales turn radius and speed by lateral place", (): void => {
    const inside = EquineTeamTrajectory(base, { role: "wheeler", ahead: 2, lateral: 1 });
    assert.ok(Math.abs(inside.start.x - 1) <= 1e-12);
    assert.ok(Math.abs(inside.start.z - 2) <= 1e-12);
    const firstLeg = inside.legs[0];
    assert.ok(firstLeg !== undefined && firstLeg.kind === "straight");
    assert.ok(Math.abs(firstLeg.length - 18) <= 1e-12);

    // On a left turn (angle > 0), lateral +1 reduces radius from 10 to 9 and speed from 4 to 3.6 m/s.
    const turnLegs = inside.legs.filter((leg) => leg.kind === "turn");
    assert.equal(turnLegs.length, 2);
    for (const leg of turnLegs) assert.ok(Math.abs(leg.radius - 9) <= 1e-12);
    const speeds = inside.speeds ?? [];
    assert.ok(Math.abs((speeds[1] ?? 0) - 3.6) <= 1e-12);
    assert.ok(Math.abs((speeds[2] ?? 0) - 3.6) <= 1e-12);
    assert.ok(Math.abs((speeds[speeds.length - 1] ?? 0) - 4) <= 1e-12);
  });

  test("brakes the last leg to zero when stop is requested", (): void => {
    const stopping = EquineTeamTrajectory({ ...base, stop: true }, { role: "wheeler", ahead: 0, lateral: 0 });
    assert.equal(stopping.speeds?.at(-1), 0);
  });

  test("throws RangeError when a speed transition piece does not fit inside its leg", (): void => {
    const tight: AutoMovieArchetypeEquineTeamPlan.IParams = {
      ...base,
      cruise: 6,
      rate: 0.2,
      legs: [
        { kind: "straight", length: 10 },
        { kind: "turn", radius: 5, angle: 5 },
      ],
    };
    assert.throws((): unknown => EquineTeamTrajectory(tight, { role: "wheeler", ahead: 0, lateral: 1 }), RangeError);
  });
});
