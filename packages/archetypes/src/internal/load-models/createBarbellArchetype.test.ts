import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieModelPart } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBarbell } from "../../gym/AutoMovieArchetypeBarbell";
import { createBarbellArchetype } from "./createBarbellArchetype";
import { BARBELL_BETWEEN } from "./BARBELL_BETWEEN";
import { BARBELL_HAND } from "./BARBELL_HAND";
import { BARBELL_SHOULDER } from "./BARBELL_SHOULDER";
import { BARBELL_THICK } from "./BARBELL_THICK";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const ROUNDING: number = 1e-12;

/** The x-extent a rod laid along X spans. */
function span(model: AutoMovieArchetype, id: string): readonly [number, number] {
  const part: IAutoMovieModelPart | undefined = model.parts.find((candidate) => candidate.id === id);
  assert.ok(part?.geometry.type === "primitive" && part.geometry.shape.type === "cylinder" && part.transform, id);
  const half = AutoMovieEngineQuaternion.rotateVector(part.transform.rotation, { x: 0, y: part.geometry.shape.height / 2, z: 0 });
  const a: number = part.transform.translation.x - half.x;
  const b: number = part.transform.translation.x + half.x;
  return [Math.min(a, b), Math.max(a, b)];
}

function total(model: AutoMovieArchetype): number {
  return Object.values(model.masses).reduce((sum, mass) => sum + mass, 0);
}

test("weighs the bar and both loads together", (): void => {
  for (const [kind, bar] of [["mens", 20], ["womens", 15]] satisfies [AutoMovieArchetypeBarbell.Kind, number][])
    for (const load of [0, 12.5]) assert.ok(Math.abs(total(requireArchetypeFixture(createBarbellArchetype({ kind, load }, 3))) - (bar + 2 * load)) <= 1e-9, `${kind} ${load}`);
});

test("lays a grip piece of the shaft centred on each hand, so the shaft a hand closes on is its own", (): void => {
  const model = requireArchetypeFixture(createBarbellArchetype({ kind: "mens", grip: 0.8 }, 3));
  const hand: number = BARBELL_HAND;
  const [low, high] = span(model, "shaft-grip-left");
  assert.ok(Math.abs(low - (0.4 - hand)) <= ROUNDING && Math.abs(high - (0.4 + hand)) <= ROUNDING);
  const [middleLow, middleHigh] = span(model, "shaft-middle");
  assert.ok(Math.abs(middleLow + (0.4 - hand)) <= ROUNDING && Math.abs(middleHigh - (0.4 - hand)) <= ROUNDING);
  const grip = model.affordances.find(({ id }) => id === "gripRight");
  assert.ok(grip && Math.abs(grip.frame.translation.x + 0.4) <= ROUNDING);
});

test("loads discs outward from each collar's shoulder, no further than the sleeve's end", (): void => {
  const collar: number = BARBELL_BETWEEN / 2 + BARBELL_SHOULDER;
  const [low, high] = span(requireArchetypeFixture(createBarbellArchetype({ kind: "mens", load: 10 }, 3)), "discs-left");
  assert.ok(Math.abs(low - collar) <= ROUNDING && Math.abs(high - (collar + 10 * BARBELL_THICK)) <= ROUNDING);
  // The band's heaviest 100 kg side still ends on the sleeve, short of the bar's 1.1 m half length.
  const heaviest: number = span(requireArchetypeFixture(createBarbellArchetype({ kind: "mens", load: 100 }, 3)), "discs-left")[1];
  assert.ok(Math.abs(heaviest - (collar + 100 * BARBELL_THICK)) <= ROUNDING && heaviest <= 1.1);
  assert.equal(requireArchetypeFixture(createBarbellArchetype({ kind: "mens", load: 0 }, 3)).parts.some(({ id }) => id.startsWith("discs")), false);
});

test("refuses a grip outside its band", (): void => {
  assertArchetypeRefused(createBarbellArchetype({ kind: "womens", grip: 1.3 }, 3), { archetype: "barbell", axis: "grip", value: 1.3 });
});
