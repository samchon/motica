import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  AutoMovieViolationKind,
  IAutoMoviePlantingCluster,
  IAutoMoviePlantingDomain,
  IAutoMoviePlantingFoliage,
} from "@automovie/interface";

import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { plantingCluster } from "../internal/test/render/plantingCluster";
import { plantingRecipe } from "../internal/test/render/plantingRecipe";
import { AutoMovieEnginePlanting } from "./AutoMovieEnginePlanting";

type Structure = IAutoMoviePlantingDomain["structure"];

/** A structure patch keeping the rest of the branching law. */
function structure(patch: Partial<Structure>): Partial<IAutoMoviePlantingDomain> {
  return { structure: { ...plantingRecipe().structure, ...patch } };
}

/** A foliage rule with a patch. */
function foliage(patch: Partial<IAutoMoviePlantingFoliage>): Partial<IAutoMoviePlantingDomain> {
  return { foliage: { density: 1, minLevel: 0, size: { x: 1, y: 1, z: 1 }, scaleJitter: 0, rollJitter: 0, ...patch } };
}

/** The fern's leaf rule: eight blades at full growth. */
const EIGHT: IAutoMoviePlantingFoliage = { density: 4, minLevel: 1, size: { x: 0.05, y: 0.1, z: 0.05 }, scaleJitter: 0, rollJitter: 0 };

/** Assert each one-change recipe is refused with its kind at its path; other findings may coexist. */
function refuses(cases: [string, Partial<IAutoMoviePlantingDomain>, AutoMovieViolationKind, string][]): void {
  for (const [title, overrides, kind, path] of cases)
    assert.ok(hasViolation(AutoMovieEnginePlanting.validatePlantingDomain({ domain: plantingRecipe(overrides) }), kind, path), `${title}: ${kind} at ${path}`);
}

describe("AutoMovieEnginePlanting.validatePlantingDomain", () => {
  it("admits the complete recipe, an onset just short of starving the deepest level, and leaves within their cap", () => {
    for (const overrides of [{}, { growth: { stage: 1, onset: 0.49 } }, { foliage: EIGHT, budget: { maxBranches: 64, maxLeaves: 8 } }])
      assert.ok(AutoMovieEnginePlanting.validatePlantingDomain({ domain: plantingRecipe(overrides) }).success);
  });

  it("names the seed and the branching law", () => {
    const child = (patch: Partial<Structure["children"][number]>): Structure["children"][number] => ({ id: "a", direction: { x: 1, y: 1, z: 0 }, offset: 0.5, ...patch });
    refuses([
      ["fractional seed", { seed: 1.5 }, "type", "$input.seed"],
      ["no level", structure({ levels: 0 }), "type", "structure.levels"],
      ["13 levels", structure({ levels: 13 }), "type", "structure.levels"],
      ["zero axis", structure({ axis: { x: 0, y: 0, z: 0 } }), "type", "structure.axis"],
      ["zero length", structure({ length: 0 }), "range", "structure.length"],
      ["negative radius", structure({ radius: -1 }), "range", "structure.radius"],
      ["length ratio above one", structure({ lengthRatio: 1.5 }), "range", "structure.lengthRatio"],
      ["zero radius ratio", structure({ radiusRatio: 0 }), "range", "structure.radiusRatio"],
      ["direction jitter 2", structure({ directionJitter: 2 }), "range", "structure.directionJitter"],
      ["negative length jitter", structure({ lengthJitter: -1 }), "range", "structure.lengthJitter"],
      ["gravitropism -2", structure({ gravitropism: -2 }), "range", "structure.gravitropism"],
      ["no child", structure({ children: [] }), "type", "structure.children"],
      ["17 children", structure({ children: Array.from({ length: 17 }, (_, index) => child({ id: `c${index}` })) }), "range", "structure.children"],
      ["repeated child", structure({ children: [child({}), child({ direction: { x: -1, y: 1, z: 0 }, offset: 1 })] }), "type", "structure.children[1].id"],
      ["zero child direction", structure({ children: [child({ direction: { x: 0, y: 0, z: 0 } })] }), "type", "structure.children[0].direction"],
      ["offset 2", structure({ children: [child({ offset: 2 })] }), "range", "structure.children[0].offset"],
    ]);
  });

  it("names the growth state, an onset that starves the deepest level included", () => {
    refuses([
      ["stage 1.5", { growth: { stage: 1.5, onset: 0.25 } }, "range", "growth.stage"],
      ["negative onset", { growth: { stage: 1, onset: -0.5 } }, "range", "growth.onset"],
      // 1 - onset (levels - 1) = 0 leaves level 2 no span to emerge in.
      ["onset 1/2 at three levels", { growth: { stage: 1, onset: 0.5 } }, "range", "growth.onset"],
    ]);
  });

  it("names the pruning envelope and the foliage rule", () => {
    refuses([
      ["flat box", { pruning: { kind: "box", min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 1, z: 1 } } }, "range", "pruning.max.x"],
      ["zero sphere", { pruning: { kind: "sphere", center: { x: 0, y: 0, z: 0 }, radius: 0 } }, "range", "pruning.radius"],
      ["zero density", foliage({ density: 0 }), "range", "foliage.density"],
      ["negative minimum level", foliage({ minLevel: -1 }), "type", "foliage.minLevel"],
      ["flat leaf", foliage({ size: { x: 1, y: 0, z: 1 } }), "range", "foliage.size.y"],
      ["scale jitter 2", foliage({ scaleJitter: 2 }), "range", "foliage.scaleJitter"],
      ["negative roll jitter", foliage({ rollJitter: -1 }), "range", "foliage.rollJitter"],
    ]);
  });

  it("names caps out of range and a law or foliage rule outgrowing its own cap, which growth would throw", () => {
    refuses([
      ["no branch", { budget: { maxBranches: 0, maxLeaves: 8 } }, "type", "budget.maxBranches"],
      ["negative leaves", { budget: { maxBranches: 8, maxLeaves: -1 } }, "type", "budget.maxLeaves"],
      ["seven branches in three", { budget: { maxBranches: 3, maxLeaves: 8 } }, "range", "budget.maxBranches"],
      ["eight blades in two", { foliage: EIGHT, budget: { maxBranches: 64, maxLeaves: 2 } }, "range", "budget.maxLeaves"],
    ]);
    assert.throws(() => AutoMovieEnginePlanting.growPlanting(plantingRecipe({ foliage: EIGHT, budget: { maxBranches: 64, maxLeaves: 2 } })), {
      message: /exceeded its declared cap of 2 leaves/,
    });
  });

  it("refuses an absurd depth without walking it, and a fractional cap without also calling it outgrown", () => {
    const validate = (overrides: Partial<IAutoMoviePlantingDomain>) => AutoMovieEnginePlanting.validatePlantingDomain({ domain: plantingRecipe(overrides) });
    assert.equal(validate({ ...structure({ levels: Number.MAX_SAFE_INTEGER }), budget: { maxBranches: 1, maxLeaves: 0 } }).success, false);
    const fractional = validate({ budget: { maxBranches: 3.5, maxLeaves: 8 } });
    assert.ok(!fractional.success && fractional.errors.every((item) => item.kind !== "range"));
  });
});

describe("AutoMovieEnginePlanting.validatePlantingCluster", () => {
  it("admits the complete cluster and names each field out of range", () => {
    assert.ok(AutoMovieEnginePlanting.validatePlantingCluster({ cluster: plantingCluster() }).success);
    const scale = (min: number, max: number): IAutoMoviePlantingCluster["scale"] => ({ min: { x: min, y: 1, z: 1 }, max: { x: max, y: 1, z: 1 } });
    const cases: [string, Partial<IAutoMoviePlantingCluster>, AutoMovieViolationKind, string][] = [
      ["no member", { count: 0 }, "type", "$input.count"],
      ["10,001 members", { count: 10_001 }, "type", "$input.count"],
      ["negative x extent", { extent: { x: -1, z: 2 } }, "range", "$input.extent.x"],
      ["negative z extent", { extent: { x: 1, z: -2 } }, "range", "$input.extent.z"],
      ["fractional seed", { seed: 0.5 }, "type", "$input.seed"],
      ["negative spacing", { minSpacing: -1 }, "range", "$input.minSpacing"],
      ["no attempt", { attempts: 0 }, "type", "$input.attempts"],
      ["65 attempts", { attempts: 65 }, "type", "$input.attempts"],
      ["zero minimum scale", { scale: scale(0, 1) }, "range", "$input.scale.min.x"],
      ["maximum below minimum", { scale: scale(1, 0.5) }, "range", "$input.scale.max.x"],
      ["yaw jitter 2", { yawJitter: 2 }, "range", "$input.yawJitter"],
    ];
    for (const [title, overrides, kind, path] of cases)
      assert.ok(hasViolation(AutoMovieEnginePlanting.validatePlantingCluster({ cluster: plantingCluster(overrides) }), kind, path), `${title}: ${kind} at ${path}`);
  });
});
