import type { IAutoMovieErrorFeasible } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";

import { climbEscalatorArchetype } from "./climbEscalatorArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const flight = (t: number): IAutoMovieTransform => ({
  translation: { x: 0, y: t, z: t },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
});

describe("climbEscalatorArchetype", (): void => {
  test("climbs the running flight with the steps", (): void => {
    assert.equal(requireArchetypeFixture(climbEscalatorArchetype({ direction: "up", flight }, "up")), flight);
    assert.equal(requireArchetypeFixture(climbEscalatorArchetype({ direction: "down", flight }, "down")), flight);
  });

  test("climbs against the steps only when the author says so", (): void => {
    assert.equal(requireArchetypeFixture(climbEscalatorArchetype({ direction: "down", flight }, "up", true)), flight);
    for (const against of [undefined, false]) {
      const result = climbEscalatorArchetype({ direction: "down", flight }, "up", against);
      assert.equal(result.success, false);
      const error = result.errors[0];
      assert.ok(error);
      assert.equal(error.archetype, "escalator");
      assert.equal(error.axis, "climb.heading");
      assert.equal(error.value, "up");
      const feasible: IAutoMovieErrorFeasible | null = error.feasible;
      assert.ok(feasible?.kind === "alternatives");
      assert.deepEqual(feasible.values, ["down"]);
      assert.equal(error.reason, "the escalator runs down");
    }
  });
});
