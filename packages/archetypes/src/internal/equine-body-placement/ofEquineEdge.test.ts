import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import { ofEquineEdge } from "./ofEquineEdge";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("ofEquineEdge", (): void => {
  // Level for 4 m, up 1 m over 4 m, then level again.
  const legs: AutoMovieArchetypeQuadruped.IRideLeg[] = [
    { kind: "straight", length: 4 },
    { kind: "straight", length: 4, rise: 1 },
    { kind: "straight", length: 4 },
  ];
  const plan = requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs,
  }));
  const hooves = {
    leftFore: { x: 0.2, y: 0, z: 0.7 },
    rightFore: { x: -0.2, y: 0, z: 0.7 },
    leftHind: { x: 0.2, y: 0, z: -0.6 },
    rightHind: { x: -0.2, y: 0, z: -0.6 },
  };

  test("pitches a slope's two edges by the grade on each side, nose up as negative", (): void => {
    const [onto, off] = ofEquineEdge(legs, 1, plan, hooves);
    assert.ok(onto !== undefined && off !== undefined);
    const grade: number = (-Math.atan(1 / 4) * 180) / Math.PI;
    assert.ok(onto.before === 0 && Math.abs(onto.after - grade) <= 1e-12);
    assert.ok(Math.abs(off.before - grade) <= 1e-12 && off.after === 0);
  });

  test("places the edges at the leg's ends and carries the fore and hind reach", (): void => {
    const span = plan.legSpans[1];
    assert.ok(span !== undefined);
    const [onto, off] = ofEquineEdge(legs, 1, plan, hooves);
    assert.ok(onto !== undefined && off !== undefined);
    assert.equal(onto.at, span.from);
    assert.equal(off.at, span.from + span.span);
    for (const edge of [onto, off]) assert.ok(edge.ahead === 0.7 && edge.behind === 0.6);
  });

  test("treats the path's ends as level", (): void => {
    const [first] = ofEquineEdge(legs, 0, plan, hooves);
    const [, last] = ofEquineEdge(legs, 2, plan, hooves);
    assert.ok(first !== undefined && last !== undefined && first.before === 0 && last.after === 0);
  });
});
