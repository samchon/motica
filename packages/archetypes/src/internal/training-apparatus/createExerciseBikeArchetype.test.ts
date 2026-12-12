import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createExerciseBikeArchetype } from "./createExerciseBikeArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const PARAMS = { saddleHeight: 0.9, handlebarHeight: 1.05, handlebarWidth: 0.5, saddleWidth: 0.16, crank: 0.17 };

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createExerciseBikeArchetype", (): void => {
  test("stands on the Peloton's 120 by 60 cm footprint at its 61 kg", (): void => {
    const bike = requireArchetypeFixture(createExerciseBikeArchetype({}, 1));
    near(archetypeExtent(bike, "z", ["base"]).size, 1.2, "footprint length");
    near(archetypeExtent(bike, "x", ["base"]).size, 0.6, "footprint width");
    near(archetypeExtent(bike, "y").low, 0, "on the floor");
    assert.equal(bike.body.mass, 61);
  });

  test("seats the rider astride the saddle top, feet on the crank's two pedals", (): void => {
    const bike = requireArchetypeFixture(createExerciseBikeArchetype(PARAMS, 2));
    near(archetypeExtent(bike, "y", ["saddle"]).high, 0.9, "saddle top");
    near(archetypeExtent(bike, "x", ["saddle"]).size, 0.16, "saddle width");
    const saddle = bike.affordance("saddle");
    near(saddle.frame.translation.y, 0.9, "seat on the saddle top");
    assert.equal(saddle.astride, true);
    assert.deepEqual(saddle.footrests, { left: "leftPedal", right: "rightPedal" });
  });

  test("puts the pedals opposite each other a crank's length from the bracket, riding the crank", (): void => {
    const bike = requireArchetypeFixture(createExerciseBikeArchetype(PARAMS, 3));
    const crank = bike.affordance("crank");
    assert.equal(crank.radius, 0.17);
    const left = bike.affordance("leftPedal").frame.translation;
    const right = bike.affordance("rightPedal").frame.translation;
    near(left.y + right.y, 2 * crank.frame.translation.y, "pedals opposite about the bracket");
    near(left.y - right.y, 2 * 0.17, "a crank's length either way");
    near(left.x, -right.x, "mirrored across");
    for (const pedal of ["leftPedal", "rightPedal"] satisfies ("leftPedal" | "rightPedal")[]) assert.equal(bike.affordance(pedal).rides, "crank");
    // The crank turns about the bottom bracket's axle, its frame's +Y, across the bike.
    near(Math.abs(AutoMovieEngineQuaternion.rotateVector(crank.frame.rotation, AutoMovieEngineVector3.create(0, 1, 0)).x), 1, "axle across X");
  });

  test("spreads the handlebar to its width at its height, a grip near each end", (): void => {
    const bike = requireArchetypeFixture(createExerciseBikeArchetype(PARAMS, 4));
    near(archetypeExtent(bike, "x", ["handlebar"]).size, 0.5, "handlebar width");
    for (const [id, sign] of [["leftGrip", 1], ["rightGrip", -1]] satisfies ["leftGrip" | "rightGrip", number][]) {
      const grip = bike.affordance(id).frame.translation;
      near(grip.y, 1.05, `${id} height`);
      assert(sign * grip.x > 0 && Math.abs(grip.x) < 0.25, `${id} on its side, inside the bar's end`);
    }
  });
});
