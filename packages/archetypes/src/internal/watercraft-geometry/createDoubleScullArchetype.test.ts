import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { AutoMovieArchetypeDoubleScull } from "../../vehicles/AutoMovieArchetypeDoubleScull";
import { createDoubleScullArchetype } from "./createDoubleScullArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createDoubleScullArchetype", (): void => {
  test("returns the bad beam and oar length together through the public factory", (): void => {
    const result = AutoMovieArchetypeDoubleScull.create({ beam: 0, oarLength: 0 });
    assert.equal(result.success, false);
    assert.deepEqual(result.errors.map((error) => error.path).sort(), [
      "$input.beam",
      "$input.oarLength",
    ]);
  });

  test("builds the fixed 9.4 m shell with 2.9 m sculls", (): void => {
    const scull = requireArchetypeFixture(createDoubleScullArchetype({}, 3));
    assert.equal(scull.dimensions.length, 9.4);
    assert.equal(scull.dimensions.oarLength, 2.9);
  });

  test("puts the bow seat 0.83 m ahead of amidships and the stroke seat 0.96 m behind", (): void => {
    const scull = requireArchetypeFixture(createDoubleScullArchetype());
    const bow: IAutoMovieAffordance = scull.affordance("bowSlide");
    const stroke: IAutoMovieAffordance = scull.affordance("strokeSlide");
    assert.ok(Math.abs(bow.frame.translation.z - 0.83) < 1e-12);
    assert.ok(Math.abs(stroke.frame.translation.z + 0.96) < 1e-12);
  });
});
