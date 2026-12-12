import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { afterEquineComfortArchetype } from "./afterEquineComfortArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("afterEquineComfortArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 55));
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 3 }],
  }));
  const halted: number = ride.duration;

  test("plays an act after the halt on the expression layer", (): void => {
    const comfort = requireArchetypeFixture(afterEquineComfortArchetype(horse, ride, [{ kind: "shake", from: halted, seconds: 2 }]));
    assert.ok(comfort.duration >= halted + 2);
  });

  test("orders acts by their start before it judges overlaps", (): void => {
    const comfort = requireArchetypeFixture(afterEquineComfortArchetype(horse, ride, [
      { kind: "yawn", from: halted + 3, seconds: 1 },
      { kind: "shake", from: halted, seconds: 2 },
    ]));
    assert.ok(comfort.duration >= halted + 4);
  });

  test("refuses an empty window, an overlap, an act in motion and a strokeless paw", (): void => {
    const cases = [
      [{ kind: "shake", from: halted, seconds: 0 }],
      [
        { kind: "shake", from: halted, seconds: 2 },
        { kind: "yawn", from: halted + 1, seconds: 1 },
      ],
      [{ kind: "shake", from: halted / 2, seconds: 1 }],
      [{ kind: "paw", side: "left", strokes: 0, from: halted, seconds: 2 }],
    ] satisfies Parameters<typeof afterEquineComfortArchetype>[2][];
    for (const acts of cases) {
      const result = afterEquineComfortArchetype(horse, ride, acts);
      assertArchetypeRefused(result);
      assert.equal(result.value, ride);
    }
  });
});
