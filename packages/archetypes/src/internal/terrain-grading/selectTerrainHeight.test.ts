import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieEnvironmentModule, IAutoMovieHeightRule, IAutoMovieTerrainRecipe, IAutoMovieTransform } from "@automovie/interface";

import type { ITerrainBase } from "./ITerrainBase";
import type { ITerrainGrades } from "./ITerrainGrades";
import { selectTerrainHeight } from "./selectTerrainHeight";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const IDENTITY: IAutoMovieTransform = { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
const CONTEXT: IAutoMovieEnvironmentModule.IContext = { id: "terrain", seed: 1, frame: IDENTITY, anchor: () => ({ success: true, value: IDENTITY }) };
const RECIPE: IAutoMovieTerrainRecipe = { size: { width: 8, depth: 8 } };
const LEVEL: IAutoMovieHeightRule = { kind: "constant", value: 0 };
const ANALYTIC: ITerrainBase = { rule: LEVEL, pitch: Infinity, sample: (): number => 0 };

function grades(featureSize: number, commonLevel: number | undefined): ITerrainGrades {
  return { featureSize, commonLevel, paths: [], cuts: [], height: (): number => commonLevel ?? 0, protectedArea: (): null => null };
}

/** The baked lattice's columns, spacing and samples. */
function lattice(rule: IAutoMovieHeightRule): [number, number, number, number[]] {
  if (rule.kind !== "heightfield") throw new Error(`Expected a heightfield, not ${rule.kind}.`);
  return [rule.columns, rule.rows, rule.spacingX, [...new Set(rule.samples)]];
}

test("keeps the base's analytic rule when no grade constrains it", (): void => {
  assert.equal(requireArchetypeFixture(selectTerrainHeight(CONTEXT, RECIPE, 0.01, ANALYTIC, grades(Infinity, undefined))), LEVEL);
});

test("keeps a level rule whose height every grade shares", (): void => {
  assert.equal(requireArchetypeFixture(selectTerrainHeight(CONTEXT, RECIPE, 0.01, ANALYTIC, grades(1, 0))), LEVEL);
});

test("bakes a grade that departs from the base with each cell's diagonal inside the narrowest feature", (): void => {
  // A 1 m feature allows 1/sqrt(2) m cells: ceil(8 sqrt(2)) = 12 cells of 2/3 m.
  const [columns, rows, spacing, samples] = lattice(requireArchetypeFixture(selectTerrainHeight(CONTEXT, RECIPE, 0.01, ANALYTIC, grades(1, 2))));
  assert.deepEqual([columns, rows, samples], [13, 13, [2]]);
  assert.ok(Math.abs(spacing - 2 / 3) <= 1e-12);
});

test("bakes a sampled relief at its own first pitch when no grade is narrower", (): void => {
  const rolling: ITerrainBase = { rule: undefined, pitch: 2, sample: (): number => 0 };
  assert.deepEqual(lattice(requireArchetypeFixture(selectTerrainHeight(CONTEXT, RECIPE, 0.01, rolling, grades(Infinity, undefined)))), [5, 5, 2, [0]]);
});
