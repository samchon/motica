import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieFluidDomain,
  IAutoMovieValidateWaterFeatures,
  IAutoMovieConstraintValidation,
  IAutoMovieWaterFeature,
} from "@automovie/interface";

import { validateWaterFeatures } from "./validateWaterFeatures";

/** A court bounded by x, z in [0, 2] and y in [0, 1], a rim wall, and a volume-less garden. */
const house: IAutoMovieBuiltEnvironment = {
  version: 1,
  id: "house",
  units: "meter",
  buildings: [],
  models: [],
  modelReferences: [],
  elements: [],
  spaces: [
    {
      id: "court",
      kind: "court",
      parent: null,
      cells: [
        {
          id: "box",
          planes: [
            { normal: { x: 1, y: 0, z: 0 }, offset: 2 },
            { normal: { x: -1, y: 0, z: 0 }, offset: 0 },
            { normal: { x: 0, y: 1, z: 0 }, offset: 1 },
            { normal: { x: 0, y: -1, z: 0 }, offset: 0 },
            { normal: { x: 0, y: 0, z: 1 }, offset: 2 },
            { normal: { x: 0, y: 0, z: -1 }, offset: 0 },
          ],
        },
      ],
    },
    { id: "garden", kind: "garden", parent: null, cells: [] },
  ],
  boundaries: [
    { id: "rim", kind: "wall", spaces: ["court"], elements: [] },
    { id: "fence", kind: "wall", spaces: ["garden"], elements: [] },
  ],
  openings: [],
  connectors: [],
  surfaces: [],
  walkable: [],
};

/** A stable 2 x 2 pool of unit cells from origin (x0, 0, 0). */
function pool(id: string = "pool", x0: number = 0): IAutoMovieFluidDomain {
  return {
    version: 1,
    id,
    units: "meter",
    grid: { columns: 2, rows: 2, cellX: 1, cellZ: 1, origin: { x: x0, y: 0, z: 0 } },
    solver: {
      fixedStepDuration: 0.1,
      gravity: 10,
      drag: 0,
      dryDepth: 0,
      referenceDepth: 0.1,
      maxSteps: 10,
    },
    boundaries: { xMin: "wall", xMax: "wall", zMin: "wall", zMax: "wall" },
    bed: [0, 0, 0, 0],
    depth: [0.1, 0.1, 0.1, 0.1],
    solid: [false, false, false, false],
    sources: [],
    drains: [],
    sprays: [],
  };
}

function feature(partial: Partial<IAutoMovieWaterFeature> = {}): IAutoMovieWaterFeature {
  return {
    id: "basin",
    environment: "house",
    space: "court",
    domain: "pool",
    kind: "pond",
    mode: "static",
    boundaries: ["rim"],
    material: null,
    ...partial,
  };
}

function props(
  partial: Partial<IAutoMovieValidateWaterFeatures.IProps> = {},
): IAutoMovieValidateWaterFeatures.IProps {
  return { environment: house, features: [feature()], domains: [pool()], ...partial };
}

function refusals(validation: IAutoMovieConstraintValidation): [string, string][] {
  return validation.success
    ? []
    : validation.errors.map((v) => [v.path, v.expected]);
}

test("admits a resolved feature whose lattice stands in its basin", () => {
  assert.deepEqual(validateWaterFeatures(props()), { success: true, value: null });
});

test("reports the first bed centre outside the basin", () => {
  // From x0 = 1 the centres are x = 1.5 and 2.5; (2.5, 0, 0.5) is outside.
  assert.deepEqual(validateWaterFeatures(props({ domains: [pool("pool", 1)] })), {
    success: false,
    value: null,
    errors: [
      {
        domain: "constraint",
        kind: "type",
        path: "$input.features[0].domain",
        expected: 'fluid lattice of "pool" reaches outside basin space "court"',
        reason: 'fluid lattice of "pool" reaches outside basin space "court"',
        fix: "Use a value for $input.features[0].domain that meets the requirement (fluid lattice of \"pool\" reaches outside basin space \"court\")",
        value: { x: 2.5, y: 0, z: 0.5 },
        severity: "error",
      },
    ],
  });
});

test("measures no geometry for a volume-less basin or an unsound domain", () => {
  assert.deepEqual(
    refusals(
      validateWaterFeatures(
        props({ domains: [pool("pool", 5)], features: [feature({ space: "garden", boundaries: ["fence"] })] }),
      ),
    ),
    [],
  );
  const unsound: IAutoMovieFluidDomain = { ...pool("pool", 5), bed: [0] };
  assert.deepEqual(refusals(validateWaterFeatures(props({ domains: [unsound] }))), [
    ["$input.domains[0].bed", "bed must hold exactly one value per cell (4), but held 1"],
  ]);
});

test("judges a duplicated domain id by its last record", () => {
  // The first record would stray; the last, sound and inside, is measured.
  assert.deepEqual(refusals(validateWaterFeatures(props({ domains: [pool("pool", 5), pool()] }))), [
    ["$input.domains[1].id", 'fluid domain id "pool" is duplicated'],
  ]);
});

test("refuses references that do not resolve and rims that do not bound the basin", () => {
  assert.deepEqual(
    refusals(
      validateWaterFeatures(
        props({
          features: [
            feature({ environment: "barn", space: "attic", boundaries: ["gate", "rim", "rim"] }),
            feature({ boundaries: ["fence"], domain: "lake" }),
          ],
        }),
      ),
    ),
    [
      ["$input.features[0].environment", 'water feature must cite its owning built environment "house"'],
      ["$input.features[0].space", 'basin logical space "attic" does not resolve in built environment "house"'],
      ["$input.features[0].boundaries[0]", 'rim boundary "gate" does not resolve in built environment "house"'],
      ["$input.features[0].boundaries[1]", 'rim boundary "rim" does not bound basin space "attic"'],
      ["$input.features[0].boundaries[2]", 'rim boundary "rim" is duplicated'],
      ["$input.features[0].boundaries[2]", 'rim boundary "rim" does not bound basin space "attic"'],
      ["$input.features[1].id", 'water feature id "basin" is duplicated'],
      ["$input.features[1].boundaries[0]", 'rim boundary "fence" does not bound basin space "court"'],
      ["$input.features[1].domain", 'fluid domain "lake" was not supplied with this binding'],
    ],
  );
});
