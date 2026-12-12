import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import type { CreateScenicContainerKind } from "./CreateScenicContainerKind";
import { SCENIC_CONTAINER_BANDS } from "./SCENIC_CONTAINER_BANDS";
import { drawScenicContainerConstruction } from "./drawScenicContainerConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const KINDS: readonly CreateScenicContainerKind[] = ["coilBasket", "woodenFishBasket", "plankCoffer", "moldedCrate", "cargoPod"];

test("draws every kind's width, depth, height and weight inside its band", (): void => {
  const rows: archetypeBandSweep.IRow[] = [];
  for (const kind of KINDS)
    for (const dimension of ["width", "depth", "height", "mass"] satisfies ("width" | "depth" | "height" | "mass")[])
      rows.push({
        name: `${kind} ${dimension}`,
        ...SCENIC_CONTAINER_BANDS[kind][dimension],
        measure: (seed: number): number => requireArchetypeFixture(drawScenicContainerConstruction(kind, {}, seed)).dimensions[dimension],
      });
  assert.deepEqual(archetypeBandSweep(rows), []);
});

test("takes a fixed value as given and the band's midpoint without a seed", (): void => {
  const band = SCENIC_CONTAINER_BANDS.plankCoffer.width;
  assert.equal(requireArchetypeFixture(drawScenicContainerConstruction("plankCoffer", {})).dimensions.width, (band.minimum + band.maximum) / 2);
  assert.equal(requireArchetypeFixture(drawScenicContainerConstruction("plankCoffer", { width: 0.6 }, 3)).dimensions.width, 0.6);
  assertArchetypeRefused(drawScenicContainerConstruction("plankCoffer", { width: 2 }), { axis: "width" });
});

test("names each prop and knocks plastic for the crate and the pod and wood for the rest", (): void => {
  for (const [kind, name, acoustic] of [
    ["coilBasket", "coil basket", "wood"],
    ["woodenFishBasket", "wooden fish basket", "wood"],
    ["plankCoffer", "plank coffer", "wood"],
    ["moldedCrate", "molded crate", "plastic"],
    ["cargoPod", "cargo pod", "plastic"],
  ] satisfies [CreateScenicContainerKind, string, string][]) {
    const { builder } = requireArchetypeFixture(drawScenicContainerConstruction(kind, { id: `set/${kind}` }, 1));
    builder.box("body", AutoMovieEngineVector3.create(0.3, 0.3, 0.3), AutoMovieEngineVector3.create(0, 0.15, 0));
    const model = builder.build(1);
    assert.equal(model.name, name);
    assert.equal(model.acoustic, acoustic);
    assert.equal(model.id, `set/${kind}`);
  }
});
