import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeEquineBank } from "../../animals/AutoMovieArchetypeEquineBank";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import { admitEquineBankArchetype } from "./admitEquineBankArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("admitEquineBankArchetype", (): void => {
  // Down 3 m over 4 m (grade 0.75), then a 6 m run-out.
  const face: AutoMovieArchetypeQuadruped.IRideLeg = { kind: "straight", length: 4, rise: -3 };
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
    planes: [{ id: "face", origin: { x: 0, y: 0, z: 0 }, x: [-5, 5], z: [-5, 20], slope: { x: 0, z: -0.75 } }],
  };
  const slide: AutoMovieArchetypeEquineBank.ISlide = { kind: "bank-slide", friction: 0.5, source: "hand value", entry: 0.5, exit: 0.5 };
  const tail: AutoMovieArchetypeEquineBank.ITail = { end: { x: 0, y: 1, z: -0.5 }, radius: 0.05 };
  const admit = (
    overrides: Partial<{ leg: AutoMovieArchetypeQuadruped.IRideLeg; index: number; slide: AutoMovieArchetypeEquineBank.ISlide; footing: AutoMovieArchetypeQuadrupedFooting.IScene | undefined; tail: AutoMovieArchetypeEquineBank.ITail }>,
  ) =>
    admitEquineBankArchetype(
      "horse",
      overrides.index ?? 0,
      overrides.leg ?? face,
      overrides.slide ?? slide,
      legs.length,
      plan,
      "footing" in overrides ? overrides.footing : footing,
      0.8,
      overrides.tail ?? tail,
    );
  const refused = { axis: "legs[0].equineFootwork" };

  test("sits once the hindquarters are over the face and rises by its foot", (): void => {
    const span = plan.legSpans[0];
    assert.ok(span !== undefined);
    const window = requireArchetypeFixture(admit({}));
    assert.equal(window.from, plan.when(span.from + Math.min(span.span, AutoMovieArchetypeEquineBank.REAR * 0.8)));
    assert.equal(window.to, plan.when(span.from + span.span));
    assert.ok(window.entry === 0.5 && window.exit === 0.5);
  });

  test("sits back until the tail's end keeps its clearance over the face, at most the technique's sit", (): void => {
    const clear: number = 0.05 + AutoMovieArchetypeEquineBank.CLEAR;
    const expected: number = Math.min(
      AutoMovieArchetypeEquineBank.SIT,
      ((Math.atan2(-0.5, 1) + Math.acos(clear / Math.hypot(1, 0.5))) * 180) / Math.PI,
    );
    assert.ok(Math.abs(requireArchetypeFixture(admit({})).sit - expected) <= 1e-12);
    // A tail end already within its clearance does not sit at all.
    assert.equal(requireArchetypeFixture(admit({ tail: { end: { x: 0, y: 0.06, z: -0.5 }, radius: 0.05 } })).sit, 0);
  });

  test("refuses a face that is not a straight forward descent, or has no footing or run-out", (): void => {
    assertArchetypeRefused(admit({ leg: { kind: "straight", length: 4, rise: 3 } }), refused);
    assertArchetypeRefused(admit({ leg: { kind: "straight", length: 4, rise: -3, reverse: true } }), refused);
    assertArchetypeRefused(admit({ footing: undefined }), refused);
    assertArchetypeRefused(admit({ index: 1 }), { axis: "legs[1].equineFootwork" });
  });

  test("refuses a face its friction holds, one steeper than a slide, and blends that do not fit", (): void => {
    assertArchetypeRefused(admit({ slide: { ...slide, friction: 0.75 } }), refused);
    assertArchetypeRefused(admit({ slide: { ...slide, friction: -0.1 } }), refused);
    assertArchetypeRefused(admit({ slide: { ...slide, source: "" } }), refused);
    assertArchetypeRefused(admit({ leg: { kind: "straight", length: 2, rise: -3 } }), refused);
    assertArchetypeRefused(admit({ slide: { ...slide, entry: 0 } }), refused);
    assertArchetypeRefused(admit({ slide: { ...slide, entry: 50, exit: 50 } }), refused);
  });
});
