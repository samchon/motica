import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieSoftBodyDomain,
  IAutoMovieSoftFurnishing,
  IAutoMovieValidateSoftFurnishings,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { validateSoftFurnishings } from "./validateSoftFurnishings";

/** A room bounded by one box cell, |x|, |z| <= 2 and 0 <= y <= 2, and a volume-less yard. */
const environment: IAutoMovieBuiltEnvironment = {
  version: 1,
  id: "house",
  units: "meter",
  buildings: [],
  models: [],
  modelReferences: [],
  elements: [
    {
      id: "rod",
      kind: "rod",
      parent: null,
      transform: {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      model: null,
      space: "room",
    },
  ],
  spaces: [
    {
      id: "room",
      kind: "room",
      parent: null,
      cells: [
        {
          id: "box",
          planes: [
            { normal: { x: 1, y: 0, z: 0 }, offset: 2 },
            { normal: { x: -1, y: 0, z: 0 }, offset: 2 },
            { normal: { x: 0, y: 1, z: 0 }, offset: 2 },
            { normal: { x: 0, y: -1, z: 0 }, offset: 0 },
            { normal: { x: 0, y: 0, z: 1 }, offset: 2 },
            { normal: { x: 0, y: 0, z: -1 }, offset: 2 },
          ],
        },
      ],
    },
    { id: "yard", kind: "yard", parent: null, cells: [] },
  ],
  boundaries: [],
  openings: [],
  connectors: [],
  surfaces: [],
  walkable: [],
};

/** Two particles one metre apart at y = 1, the second held by a ring anchor. */
function panel(partial: Partial<IAutoMovieSoftBodyDomain> = {}): IAutoMovieSoftBodyDomain {
  return {
    version: 1,
    id: "panel",
    units: "meter",
    lattice: { columns: 2, rows: 1 },
    solver: {
      fixedStepDuration: 0.01,
      gravity: { x: 0, y: -9.8, z: 0 },
      drag: 0,
      iterations: 4,
      stiffness: { structural: 1, shear: 1, bend: 1 },
      referenceSpeed: 1,
      maxSteps: 100,
    },
    rest: [0, 1, 0, 1, 1, 0],
    mass: [1, 1],
    anchors: [{ id: "ring", particle: 1, position: null }],
    states: [{ id: "drawn", anchors: [{ anchor: "ring", position: { x: 3, y: 1, z: 0 } }] }],
    colliders: [],
    wind: null,
    selfCollision: false,
    ...partial,
  };
}

function drape(partial: Partial<IAutoMovieSoftFurnishing> = {}): IAutoMovieSoftFurnishing {
  return {
    id: "drape",
    environment: "house",
    space: "room",
    domain: "panel",
    kind: "curtain",
    mode: "rest",
    state: null,
    supports: ["rod"],
    material: null,
    ...partial,
  };
}

function props(
  partial: Partial<IAutoMovieValidateSoftFurnishings.IProps> = {},
): IAutoMovieValidateSoftFurnishings.IProps {
  return { environment, furnishings: [drape()], domains: [panel()], ...partial };
}

function refusals(validation: IAutoMovieConstraintValidation): [string, string][] {
  return validation.success
    ? []
    : validation.errors.map((v) => [v.path, v.expected]);
}

test("admits a resolved furnishing whose held particles stay in its room", () => {
  assert.deepEqual(validateSoftFurnishings(props()), { success: true, value: null });
});

test("reports the first particle a held named state carries out of the room", () => {
  assert.deepEqual(
    validateSoftFurnishings(props({ furnishings: [drape({ state: "drawn" })] })),
    {
      success: false,
      value: null,
      errors: [
        {
          domain: "constraint",
          kind: "type",
          path: "$input.furnishings[0].domain",
          expected: 'particle 1 of "panel" is held outside space "room"',
          reason: 'particle 1 of "panel" is held outside space "room"',
          fix: "Use a value for $input.furnishings[0].domain that meets the requirement (particle 1 of \"panel\" is held outside space \"room\")",
          value: { x: 3, y: 1, z: 0 },
          severity: "error",
        },
      ],
    },
  );
});

test("inspects no particle in a space without a volume or with a malformed rest", () => {
  const outside: IAutoMovieSoftBodyDomain = panel({ rest: [0, 1, 0, 9, 1, 0], anchors: [], states: [] });
  assert.equal(validateSoftFurnishings(props({ domains: [outside] })).success, false);
  assert.deepEqual(
    validateSoftFurnishings(props({ domains: [outside], furnishings: [drape({ space: "yard" })] })),
    { success: true, value: null },
  );
  assert.deepEqual(
    refusals(validateSoftFurnishings(props({ domains: [panel({ rest: [0, 1, 0] })] }))).length > 0,
    true,
  );
});

test("reports ownership duplicates unless they are prevalidated", () => {
  const furnishings: IAutoMovieSoftFurnishing[] = [drape(), drape({ id: "sheer" })];
  assert.deepEqual(refusals(validateSoftFurnishings(props({ furnishings }))), [
    ["$input.furnishings[1].domain", 'soft body domain "panel" is already drawn by furnishing "drape"'],
  ]);
  assert.deepEqual(
    validateSoftFurnishings(props({ furnishings, domainOwnership: "prevalidated" })),
    { success: true, value: null },
  );
});

test("re-paths each domain's own findings and refuses a duplicated domain id", () => {
  const broken: IAutoMovieSoftBodyDomain = panel({ mass: [1] });
  const validation: IAutoMovieConstraintValidation = validateSoftFurnishings(
    props({ domains: [panel(), broken], furnishings: [] }),
  );
  const paths: string[] = validation.success ? [] : validation.errors.map((v) => v.path);
  assert.equal(paths[0], "$input.domains[1].id");
  assert.ok(paths.length > 1);
  for (const path of paths.slice(1)) assert.ok(path.startsWith("$input.domains[1]"), path);
});

test("refuses references that do not resolve and a duplicated support", () => {
  assert.deepEqual(
    refusals(
      validateSoftFurnishings(
        props({
          furnishings: [
            drape({
              environment: "barn",
              space: "attic",
              supports: ["hook", "rod", "rod"],
              state: "open",
            }),
            drape({ id: "drape", domain: "rug" }),
          ],
        }),
      ),
    ),
    [
      [
        "$input.furnishings[0].environment",
        'soft furnishing must cite its owning built environment "house"',
      ],
      [
        "$input.furnishings[0].space",
        'logical space "attic" does not resolve in built environment "house"',
      ],
      [
        "$input.furnishings[0].supports[0]",
        'support element "hook" does not resolve in built environment "house"',
      ],
      ["$input.furnishings[0].supports[2]", 'support element "rod" is duplicated'],
      [
        "$input.furnishings[0].state",
        'soft body domain "panel" does not declare a named state "open"',
      ],
      ["$input.furnishings[1].id", 'soft furnishing id "drape" is duplicated'],
      [
        "$input.furnishings[1].domain",
        'soft body domain "rug" was not supplied with this binding',
      ],
    ],
  );
});
