import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { drawPracticalLightConstruction } from "./drawPracticalLightConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("drawPracticalLightConstruction", (): void => {
  test("draws a taper's band midpoints unseeded and names a wax candle that sounds soft", (): void => {
    const { builder, d } = requireArchetypeFixture(drawPracticalLightConstruction<"grip">("candle", {}));
    assert.ok(Math.abs((d.length ?? NaN) - 0.255) <= 1e-12);
    assert.equal(d.diameter, 0.022);
    assert.equal(d.mass, 0.0645);
    builder.box("block", AutoMovieEngineVector3.create(0.02, 0.2, 0.02), AutoMovieEngineVector3.create(0, 0.1, 0));
    const candle = builder.build(d.mass ?? NaN);
    assert.equal(candle.name, "candle");
    assert.equal(candle.acoustic, "soft");
  });

  test("gives a fire torch its wood sound and a pendant its metal one, under the author's id", (): void => {
    for (const [kind, name, acoustic] of [
      ["fireTorch", "fire torch", "wood"],
      ["pendant", "pendant", "metal"],
    ] satisfies ["fireTorch" | "pendant", string, string][]) {
      const { builder, d } = requireArchetypeFixture(drawPracticalLightConstruction<"grip">(kind, { id: "practical" }, 4));
      builder.box("block", AutoMovieEngineVector3.create(0.1, 0.1, 0.1), AutoMovieEngineVector3.create(0, 0.05, 0));
      const light = builder.build(d.mass ?? NaN);
      assert.equal(light.id, "practical", kind);
      assert.equal(light.name, name, kind);
      assert.equal(light.acoustic, acoustic, kind);
    }
  });

  test("refuses a dimension only another kind's bands carry", (): void => {
    assertArchetypeRefused(drawPracticalLightConstruction<"grip">("candle", { cord: 1 }));
  });
});
