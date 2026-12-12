import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeEquineScramble } from "../../animals/AutoMovieArchetypeEquineScramble";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import { admitEquineScrambleArchetype } from "./admitEquineScrambleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("admitEquineScrambleArchetype", (): void => {
  // Up 3 m over 4 m (grade 0.75), then a 6 m run-out over the top edge.
  const face: AutoMovieArchetypeQuadruped.IRideLeg = { kind: "straight", length: 4, rise: 3 };
  const legs: AutoMovieArchetypeQuadruped.IRideLeg[] = [face, { kind: "straight", length: 6 }];
  const plan = requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs,
  }));
  const footing: AutoMovieArchetypeQuadrupedFooting.IScene = {
    planes: [{ id: "face", origin: { x: 0, y: 0, z: 0 }, x: [-5, 5], z: [-5, 20], slope: { x: 0, z: 0.75 } }],
  };
  const scramble: AutoMovieArchetypeEquineScramble.IScramble = {
    kind: "bank-scramble",
    friction: 0.5,
    source: "hand value",
    bound: 1,
    entry: 0.5,
    exit: 0.5,
  };
  // A bound climbs 0.75 m; a 2 m fore reaches CLIMB * 2 = 1 m.
  const reach: number = 2;
  const admit = (
    overrides: Partial<{
      leg: AutoMovieArchetypeQuadruped.IRideLeg;
      index: number;
      scramble: AutoMovieArchetypeEquineScramble.IScramble;
      footing: AutoMovieArchetypeQuadrupedFooting.IScene | undefined;
      reach: number;
    }>,
  ) =>
    admitEquineScrambleArchetype(
      "horse",
      overrides.index ?? 0,
      overrides.leg ?? face,
      overrides.scramble ?? scramble,
      legs.length,
      plan,
      "footing" in overrides ? overrides.footing : footing,
      overrides.reach ?? reach,
    );
  const refused = { axis: "legs[0].equineFootwork" };

  test("spans the face's leg and bounds it in whole strides from its start to its end", (): void => {
    const span = plan.legSpans[0];
    assert.ok(span !== undefined);
    const window = requireArchetypeFixture(admit({}));
    assert.equal(window.from, plan.when(span.from));
    assert.equal(window.to, plan.when(span.from + span.span));
    assert.ok(window.entry === 0.5 && window.exit === 0.5);
    const count: number = Math.max(1, Math.round(span.span / scramble.bound));
    assert.equal(window.bounds.length, count + 1);
    assert.equal(window.bounds[0], window.from);
    assert.equal(window.bounds[count], window.to);
    for (let k: number = 1; k < window.bounds.length; ++k) assert.ok((window.bounds[k] ?? 0) > (window.bounds[k - 1] ?? 0));
  });

  test("places the body on the plan's own placement", (): void => {
    const window = requireArchetypeFixture(admit({}));
    const t: number = (window.from + window.to) / 2;
    assert.deepEqual(window.place(t), plan.at(t).placement);
  });

  test("refuses a face that is not a straight forward climb, or has no footing or run-out", (): void => {
    assertArchetypeRefused(admit({ leg: { kind: "straight", length: 4, rise: -3 } }), refused);
    assertArchetypeRefused(admit({ leg: { kind: "straight", length: 4 } }), refused);
    assertArchetypeRefused(admit({ leg: { kind: "straight", length: 4, rise: 3, reverse: true } }), refused);
    assertArchetypeRefused(admit({ footing: undefined }), refused);
    assertArchetypeRefused(admit({ index: 1 }), { axis: "legs[1].equineFootwork" });
  });

  test("refuses a face its friction holds, one steeper than a scramble, and bounds or blends that do not fit", (): void => {
    assertArchetypeRefused(admit({ scramble: { ...scramble, friction: 0.75 } }), refused);
    assertArchetypeRefused(admit({ scramble: { ...scramble, friction: -0.1 } }), refused);
    assertArchetypeRefused(admit({ scramble: { ...scramble, source: "" } }), refused);
    assertArchetypeRefused(admit({ leg: { kind: "straight", length: 2, rise: 3 } }), refused);
    assertArchetypeRefused(admit({ scramble: { ...scramble, bound: 0 } }), refused);
    assertArchetypeRefused(admit({ scramble: { ...scramble, bound: 5 } }), refused);
    // A 1 m fore reaches 0.5 m, short of a 0.75 m bound.
    assertArchetypeRefused(admit({ reach: 1 }), refused);
    assertArchetypeRefused(admit({ scramble: { ...scramble, entry: 0 } }), refused);
    assertArchetypeRefused(admit({ scramble: { ...scramble, exit: 0 } }), refused);
    assertArchetypeRefused(admit({ scramble: { ...scramble, entry: 50, exit: 50 } }), refused);
  });
});
