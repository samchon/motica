import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieArchetypeEscalator } from "../../architecture/AutoMovieArchetypeEscalator";
import { ESCALATOR_LANDING } from "./ESCALATOR_LANDING";
import { createEscalatorArchetype } from "./createEscalatorArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const ROUNDING: number = 1e-12;

test("sizes the transitions by EN 115-1's speed and rise steps", (): void => {
  for (const [speed, rise, level, upperRadius, lowerRadius] of [
    [0.5, 4, 2, 1, 1],
    [0.5, 8, 3, 1, 1],
    [0.65, 4, 3, 1.5, 1],
    [0.75, 4, 4, 2.6, 2],
  ] satisfies [AutoMovieArchetypeEscalator.Speed, number, number, number, number][]) {
    const { dimensions } = requireArchetypeFixture(createEscalatorArchetype({ speed, rise }, 6));
    assert.deepEqual(
      [dimensions.level, dimensions.upperRadius, dimensions.lowerRadius],
      [level, upperRadius, lowerRadius],
      `${speed} m/s over ${rise} m`,
    );
  }
});

test("lands the lower landing at the floor before the comb and the upper one at the rise", (): void => {
  const escalator = requireArchetypeFixture(createEscalatorArchetype({ rise: 4.5 }, 6));
  const lower = escalator.affordances.find(({ id }) => id === "lowerLanding");
  const upper = escalator.affordances.find(({ id }) => id === "upperLanding");
  assert.ok(lower !== undefined && upper !== undefined);
  assert.deepEqual(lower.frame.translation, { x: 0, y: 0, z: -ESCALATOR_LANDING / 2 });
  assert.ok(Math.abs(upper.frame.translation.y - 4.5) <= ROUNDING);
  assert.ok(upper.frame.translation.z > 0);
});

test("refuses 35 degrees above a 6 m rise or 0.5 m/s", (): void => {
  for (const params of [
    { incline: 35, rise: 7 },
    { incline: 35, rise: 4, speed: 0.65 },
  ] satisfies AutoMovieArchetypeEscalator.IParams[])
    assertArchetypeRefused(createEscalatorArchetype(params), { archetype: "escalator", axis: "incline", value: 35 });
  assert.doesNotThrow(() => requireArchetypeFixture(createEscalatorArchetype({ incline: 35, rise: 6, speed: 0.5 })));
});
