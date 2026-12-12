import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMoviePlantingChild,
  IAutoMoviePlantingDomain,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { validatePlantingDomain } from "./validatePlantingDomain";

const child: IAutoMoviePlantingChild = {
  id: "a",
  direction: { x: 1, y: 1, z: 0 },
  offset: 1,
};

/** Two levels of one child, four leaves a metre on every level. */
function recipe(partial: Partial<IAutoMoviePlantingDomain> = {}): IAutoMoviePlantingDomain {
  return {
    version: 1,
    id: "shrub",
    units: "meter",
    seed: 3,
    structure: {
      levels: 2,
      axis: { x: 0, y: 1, z: 0 },
      length: 1,
      radius: 0.05,
      lengthRatio: 0.5,
      radiusRatio: 0.5,
      children: [child],
      directionJitter: 0,
      lengthJitter: 0,
      gravitropism: 0,
    },
    growth: { stage: 1, onset: 0.25 },
    pruning: { kind: "none" },
    foliage: {
      density: 4,
      minLevel: 0,
      size: { x: 0.1, y: 0.2, z: 0.01 },
      scaleJitter: 0,
      rollJitter: 0,
    },
    budget: { maxBranches: 2, maxLeaves: 6 },
    ...partial,
  };
}

function structure(
  partial: Partial<IAutoMoviePlantingDomain["structure"]>,
): Partial<IAutoMoviePlantingDomain> {
  return { structure: { ...recipe().structure, ...partial } };
}

function refusals(domain: IAutoMoviePlantingDomain): [string, string][] {
  const validation: IAutoMovieConstraintValidation = validatePlantingDomain({ domain });
  return validation.success
    ? []
    : validation.errors.map((v) => [v.path, v.expected]);
}

test("admits a recipe exactly at its own caps", () => {
  // Branches 1 + 1; leaves floor(4 * 1) + floor(4 * 0.5).
  assert.deepEqual(validatePlantingDomain({ domain: recipe() }), { success: true, value: null });
});

test("refuses a fractional seed and an out-of-range level count", () => {
  // Thirteen levels also stretch the 0.25 onset over 0.25 * 12 = 3.
  assert.deepEqual(refusals(recipe({ seed: 1.5, ...structure({ levels: 13 }) })), [
    ["$input.seed", "planting seed must be a safe integer"],
    ["$input.structure.levels", "branching levels must be an integer within [1, 12]"],
    [
      "$input.growth.onset",
      "onset * (levels - 1) must stay below 1, or the deepest level could never emerge, but it is 3",
    ],
  ]);
});

test("refuses a zero trunk axis and each scalar outside its interval", () => {
  assert.deepEqual(
    refusals(
      recipe(
        structure({
          axis: { x: 0, y: 0, z: 0 },
          length: 0,
          radius: -1,
          lengthRatio: 1.5,
          radiusRatio: 0,
          directionJitter: 2,
          lengthJitter: -0.5,
          gravitropism: -2,
        }),
      ),
    ),
    [
      ["$input.structure.axis", "trunk axis must be a non-zero vector"],
      ["$input.structure.length", "trunk length must be within (0, Infinity]"],
      ["$input.structure.radius", "trunk radius must be within (0, Infinity]"],
      ["$input.structure.lengthRatio", "length ratio must be within (0, 1]"],
      ["$input.structure.radiusRatio", "radius ratio must be within (0, 1]"],
      ["$input.structure.directionJitter", "direction jitter must be within [0, 1]"],
      ["$input.structure.lengthJitter", "length jitter must be within [0, 1]"],
      ["$input.structure.gravitropism", "gravitropism must be within [-1, 1]"],
    ],
  );
});

test("refuses a law without children", () => {
  assert.deepEqual(validatePlantingDomain({ domain: recipe(structure({ children: [] })) }), {
    success: false,
    value: null,
    errors: [
      {
        domain: "constraint",
        kind: "type",
        path: "$input.structure.children",
        expected:
          "a branching law must declare at least one child, or the recursion has nothing to do",
        reason: "a branching law must declare at least one child, or the recursion has nothing to do",
        fix: "Use a value for $input.structure.children that meets the requirement (a branching law must declare at least one child, or the recursion has nothing to do)",
        value: 0,
        severity: "error",
      },
    ],
  });
});

test("refuses seventeen children with an overshoot of one", () => {
  const children: IAutoMoviePlantingChild[] = Array.from(
    { length: 17 },
    (_, index: number): IAutoMoviePlantingChild => ({ ...child, id: `c${index}` }),
  );
  const validation: IAutoMovieConstraintValidation = validatePlantingDomain({
    domain: recipe({ ...structure({ levels: 1, children }), foliage: null }),
  });
  assert.deepEqual(validation, {
    success: false,
    value: null,
    errors: [
      {
        domain: "constraint",
        kind: "range",
        path: "$input.structure.children",
        expected: "a branch may bear at most 16 children, but declared 17",
        reason: "a branch may bear at most 16 children, but declared 17",
        fix: "Use a value for $input.structure.children that meets the requirement (a branch may bear at most 16 children, but declared 17)",
        value: 17,
        overshoot: 1,
        severity: "error",
      },
    ],
  });
});

test("refuses a duplicated child, a zero child direction and an offset above one", () => {
  assert.deepEqual(
    refusals(
      recipe({
        ...structure({
          levels: 1,
          children: [child, { id: "a", direction: { x: 0, y: 0, z: 0 }, offset: 1.5 }],
        }),
        foliage: null,
      }),
    ),
    [
      ["$input.structure.children[1].id", 'child id "a" is duplicated'],
      ["$input.structure.children[1].direction", "child direction must be a non-zero vector"],
      ["$input.structure.children[1].offset", "child offset must be within [0, 1]"],
    ],
  );
});

test("refuses an onset that would keep the deepest level from emerging", () => {
  // onset * (levels - 1) = 0.5 * 2 reaches 1 exactly.
  const validation: IAutoMovieConstraintValidation = validatePlantingDomain({
    domain: recipe({
      ...structure({ levels: 3 }),
      growth: { stage: 1, onset: 0.5 },
      foliage: null,
      budget: { maxBranches: 3, maxLeaves: 0 },
    }),
  });
  assert.deepEqual(validation, {
    success: false,
    value: null,
    errors: [
      {
        domain: "constraint",
        kind: "range",
        path: "$input.growth.onset",
        expected:
          "onset * (levels - 1) must stay below 1, or the deepest level could never emerge, but it is 1",
        reason: "onset * (levels - 1) must stay below 1, or the deepest level could never emerge, but it is 1",
        fix: "Use a value for $input.growth.onset that meets the requirement (onset * (levels - 1) must stay below 1, or the deepest level could never emerge, but it is 1)",
        value: 0.5,
        overshoot: 0,
        severity: "error",
      },
    ],
  });
  assert.deepEqual(
    refusals(recipe({ growth: { stage: 1.5, onset: -0.5 } })),
    [
      ["$input.growth.stage", "growth stage must be within [0, 1]"],
      ["$input.growth.onset", "growth onset must be within [0, 1]"],
    ],
  );
});

test("refuses a box whose max does not exceed its min on each axis", () => {
  assert.deepEqual(
    refusals(
      recipe({
        pruning: { kind: "box", min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 1, z: -1 } },
      }),
    ),
    [
      ["$input.pruning.max.x", "pruning box max x must be strictly above its min (0)"],
      ["$input.pruning.max.z", "pruning box max z must be strictly above its min (0)"],
    ],
  );
});

test("refuses a sphere without a positive radius", () => {
  assert.deepEqual(
    refusals(recipe({ pruning: { kind: "sphere", center: { x: 0, y: 1, z: 0 }, radius: 0 } })),
    [["$input.pruning.radius", "pruning radius must be within (0, Infinity]"]],
  );
});

test("refuses each foliage field outside its interval", () => {
  assert.deepEqual(
    refusals(
      recipe({
        foliage: {
          density: 0,
          minLevel: 13,
          size: { x: 0.1, y: 0, z: 0.01 },
          scaleJitter: 1.5,
          rollJitter: -1,
        },
      }),
    ),
    [
      ["$input.foliage.density", "foliage density must be within (0, Infinity]"],
      ["$input.foliage.minLevel", "foliage minimum level must be an integer within [0, 12]"],
      ["$input.foliage.size.y", "leaf size y must be within (0, Infinity]"],
      ["$input.foliage.scaleJitter", "leaf scale jitter must be within [0, 1]"],
      ["$input.foliage.rollJitter", "leaf roll jitter must be within [0, 1]"],
    ],
  );
});

test("refuses caps the unpruned worst case exceeds, with the excess as overshoot", () => {
  const validation: IAutoMovieConstraintValidation = validatePlantingDomain({
    domain: recipe({ budget: { maxBranches: 1, maxLeaves: 5 } }),
  });
  assert.deepEqual(validation, {
    success: false,
    value: null,
    errors: [
      {
        domain: "constraint",
        kind: "range",
        path: "$input.budget.maxBranches",
        expected:
          "the declared branching law grows 2 segments unpruned, which its own cap of 1 refuses",
        reason: "the declared branching law grows 2 segments unpruned, which its own cap of 1 refuses",
        fix: "Use a value for $input.budget.maxBranches that meets the requirement (the declared branching law grows 2 segments unpruned, which its own cap of 1 refuses)",
        value: 1,
        overshoot: 1,
        severity: "error",
      },
      {
        domain: "constraint",
        kind: "range",
        path: "$input.budget.maxLeaves",
        expected:
          "the declared foliage rule bears 6 blades on an unpruned structure, which its own cap of 5 refuses",
        reason: "the declared foliage rule bears 6 blades on an unpruned structure, which its own cap of 5 refuses",
        fix: "Use a value for $input.budget.maxLeaves that meets the requirement (the declared foliage rule bears 6 blades on an unpruned structure, which its own cap of 5 refuses)",
        value: 5,
        overshoot: 1,
        severity: "error",
      },
    ],
  });
});

test("counts no worst case for an out-of-range depth or without foliage", () => {
  assert.deepEqual(refusals(recipe({ ...structure({ levels: 0 }), budget: { maxBranches: 1, maxLeaves: 0 } })), [
    ["$input.structure.levels", "branching levels must be an integer within [1, 12]"],
  ]);
  assert.deepEqual(
    validatePlantingDomain({ domain: recipe({ foliage: null, budget: { maxBranches: 2, maxLeaves: 0 } }) }),
    { success: true, value: null },
  );
});

test("refuses caps outside their own integer ranges", () => {
  assert.deepEqual(
    refusals(recipe({ foliage: null, budget: { maxBranches: 0.5, maxLeaves: 1_000_001 } })),
    [
      ["$input.budget.maxBranches", "branch cap must be an integer within [1, 100000]"],
      ["$input.budget.maxLeaves", "leaf cap must be an integer within [0, 1000000]"],
    ],
  );
});
