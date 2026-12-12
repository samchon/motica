import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { CAMEL_COHORTS_MEASURES } from "./CAMEL_COHORTS_MEASURES";
import { CAMEL_CONSTRUCTION } from "./CAMEL_CONSTRUCTION";
import { createCamel } from "./createCamel";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createCamel", (): void => {
  test("places the hump behind the back centre with radius proportional to cohort withers", (): void => {
    const camel = requireArchetypeFixture(createCamel({ mass: 450, cohort: "maur1" }));
    const hump = camel.parts.find((part) => part.id === "hump");
    assert.ok(hump !== undefined && hump.geometry.type === "primitive" && hump.geometry.shape.type === "sphere");
    const expectedRadius: number = CAMEL_COHORTS_MEASURES.maur1.withers * CAMEL_CONSTRUCTION.humpRadius;
    assert.ok(Math.abs(hump.geometry.shape.radius - expectedRadius) <= 1e-12);
    assert.ok(hump.transform !== null);
    assert.ok(hump.transform.translation.z < 0);
    assert.ok(AutoMovieEngineVector3.length(hump.transform.translation) > 0);
  });

  test("draws deterministic cohort dimensions from seed and refuses non-positive mass", (): void => {
    const first = requireArchetypeFixture(createCamel({ mass: 420 }, 17));
    const second = requireArchetypeFixture(createCamel({ mass: 420 }, 17));
    assert.equal(first.dimensions.withersHeight, second.dimensions.withersHeight);
    const invalid = createCamel({ mass: 0 });
    assert.equal(invalid.success, false);
    assert.deepEqual(invalid.errors.map((error) => error.path), ["$input.mass"]);
  });
});
