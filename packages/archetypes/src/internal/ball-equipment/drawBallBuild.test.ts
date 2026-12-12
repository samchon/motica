import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeBall } from "../../sport/AutoMovieArchetypeBall";
import { drawBallBuild } from "./drawBallBuild";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function built(kind: AutoMovieArchetypeBall.Kind, params: Omit<AutoMovieArchetypeBall.IParams, "kind">, seed: number) {
  const { builder, d } = requireArchetypeFixture(drawBallBuild<AutoMovieArchetypeBall.Affordance>(kind, params, seed, "rubber", "soft"));
  builder.ball("ball", 0.05, AutoMovieEngineVector3.create(0, 0.05, 0));
  return { archetype: builder.build(1), d };
}

describe("drawBallBuild", (): void => {
  test("draws a ball's dimensions inside its rule's band", (): void => {
    // ITF Rules of Tennis, Appendix I: 6.54 to 6.86 cm across, 56.0 to 59.4 g.
    for (let seed: number = 0; seed < 20; ++seed) {
      const { d } = built("tennis", {}, seed);
      assert(d.diameter !== undefined && d.diameter >= 0.0654 && d.diameter <= 0.0686, `seed ${seed} diameter`);
      assert(d.mass !== undefined && d.mass >= 0.056 && d.mass <= 0.0594, `seed ${seed} mass`);
    }
  });

  test("names a puck plainly and every other kind as its ball", (): void => {
    assert.equal(built("puck", {}, 1).archetype.name, "puck");
    assert.equal(built("basketball", {}, 1).archetype.name, "basketball ball");
  });

  test("passes the material, acoustic class and author id to the builder", (): void => {
    const { archetype } = built("football", { id: "match-ball" }, 1);
    assert.equal(archetype.id, "match-ball");
    assert.equal(archetype.acoustic, "soft");
  });

  test("refuses a dimension another kind owns", (): void => {
    assertArchetypeRefused(
      drawBallBuild("football", { length: 0.29 }, 1, "rubber", "soft"),
      { axis: "length", value: 0.29 },
    );
  });
});
