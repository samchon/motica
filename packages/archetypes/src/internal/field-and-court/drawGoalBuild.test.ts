import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeGoal } from "../../sport/AutoMovieArchetypeGoal";
import { drawGoalBuild } from "./drawGoalBuild";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function built(kind: AutoMovieArchetypeGoal.Kind, params: Omit<AutoMovieArchetypeGoal.IParams, "kind">, seed: number) {
  const { builder, d } = requireArchetypeFixture(drawGoalBuild<AutoMovieArchetypeGoal.Affordance>(kind, params, seed));
  builder.box("frame", AutoMovieEngineVector3.create(1, 1, 1), AutoMovieEngineVector3.create(0, 0.5, 0));
  return { archetype: builder.build(1), d };
}

describe("drawGoalBuild", (): void => {
  test("draws a goal at its rule's figures", (): void => {
    // IFAB Law 1: the goal 7.32 m wide and 2.44 m high.
    const { d } = built("footballGoal", {}, 1);
    assert.equal(d.width, 7.32);
    assert.equal(d.height, 2.44);
  });

  test("lays the picked net's figures over the drawn dimensions and names the goal after it", (): void => {
    // FIVB: the net's top 2.43 m for men and 2.24 m for women.
    const men = built("volleyballNet", { net: "men" }, 1);
    assert.equal(men.d.height, 2.43);
    assert.equal(men.archetype.name, "men's volleyball net");
    assert.equal(built("volleyballNet", { net: "women" }, 1).d.height, 2.24);
  });

  test("names a goal without nets by its kind, sounding as metal", (): void => {
    const { archetype } = built("handballGoal", {}, 2);
    assert.equal(archetype.name, "handball goal");
    assert.equal(archetype.acoustic, "metal");
  });

  test("refuses a dimension only another kind draws", (): void => {
    assertArchetypeRefused(drawGoalBuild("footballGoal", { ring: 0.45 }, 1), { axis: "ring", value: 0.45 });
  });
});
