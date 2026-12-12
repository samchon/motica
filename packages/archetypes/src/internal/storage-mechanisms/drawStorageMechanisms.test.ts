import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeStorage } from "../../furniture/AutoMovieArchetypeStorage";
import { drawStorageMechanisms } from "./drawStorageMechanisms";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

/** The drawn figures and the built case's identity, with one placeholder box to build. */
function drawn(kind: AutoMovieArchetypeStorage.Kind, params: Omit<AutoMovieArchetypeStorage.IParams, "kind">) {
  const { builder, d } = requireArchetypeFixture(drawStorageMechanisms(kind, params, 1));
  builder.box("case", AutoMovieEngineVector3.create(0.1, 0.1, 0.1), AutoMovieEngineVector3.create(0, 0.05, 0));
  return { d, built: builder.build(10) };
}

test("takes a named locker's width and depth from its model, over its drawn bands", (): void => {
  const { d, built } = drawn("locker", { model: "18x21" });
  assert.ok(Math.abs((d.width ?? NaN) - 18 * INCH) <= 1e-12 && Math.abs((d.depth ?? NaN) - 21 * INCH) <= 1e-12, JSON.stringify(d));
  assert.equal(built.provenance.models["model"], "18x21");
  assert.deepEqual([built.name, built.acoustic], ["locker", "metal"]);
});

test("draws a bookcase from its fixed BILLY bands, a wooden case named for its kind", (): void => {
  const { d, built } = drawn("bookcase", {});
  assert.deepEqual([d.width, d.depth, d.height], [0.8, 0.28, 2.02]);
  assert.equal(built.provenance.models["model"], undefined);
  assert.deepEqual([built.name, built.acoustic], ["bookcase", "wood"]);
});

test("rings a filing cabinet as metal and names a chest of drawers in full", (): void => {
  assert.equal(drawn("filingCabinet", {}).built.acoustic, "metal");
  assert.deepEqual([drawn("chest", {}).built.name, drawn("chest", {}).built.acoustic], ["chest of drawers", "wood"]);
});
