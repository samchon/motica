import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { prepareHandToolDraw } from "./prepareHandToolDraw";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("hands back a builder carrying the scene id, the kind's name and a metal ring", (): void => {
  const { builder } = requireArchetypeFixture(prepareHandToolDraw("hammer", { id: "bench/hammer" }, 1));
  builder.box("part", AutoMovieEngineVector3.create(0.1, 0.1, 0.1), AutoMovieEngineVector3.create(0, 0, 0));
  const model = builder.build(1);
  assert.equal(model.id, "bench/hammer");
  assert.equal(model.name, "hammer");
  assert.equal(model.acoustic, "metal");
  assert.equal(model.physicalMaterial, "composite");
});
