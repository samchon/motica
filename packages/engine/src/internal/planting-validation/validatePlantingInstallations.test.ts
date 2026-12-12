import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieFluidDomain,
  IAutoMoviePlantingCluster,
  IAutoMoviePlantingDomain,
  IAutoMoviePlantingInstallation,
  IAutoMovieValidatePlantingInstallations,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { validatePlantingInstallations } from "./validatePlantingInstallations";

/** A room bounded by one box cell, |x|, |z| <= 2 and 0 <= y <= `top`. */
function environment(top: number = 2): IAutoMovieBuiltEnvironment {
  return {
    version: 1,
    id: "house",
    units: "meter",
    buildings: [],
    models: [],
    modelReferences: [],
    elements: [
      {
        id: "tap",
        kind: "tap",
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
              { normal: { x: 0, y: 1, z: 0 }, offset: top },
              { normal: { x: 0, y: -1, z: 0 }, offset: 0 },
              { normal: { x: 0, y: 0, z: 1 }, offset: 2 },
              { normal: { x: 0, y: 0, z: -1 }, offset: 2 },
            ],
          },
        ],
      },
      { id: "yard", kind: "yard", parent: null, cells: [] },
    ],
    boundaries: [{ id: "wall", kind: "wall", spaces: ["room"], elements: [] }],
    openings: [],
    connectors: [],
    surfaces: [],
    walkable: [],
  };
}

/** A 1 m upright stem of radius 0.05 without foliage. */
const stem: IAutoMoviePlantingDomain = {
  version: 1,
  id: "stem",
  units: "meter",
  seed: 1,
  structure: {
    levels: 1,
    axis: { x: 0, y: 1, z: 0 },
    length: 1,
    radius: 0.05,
    lengthRatio: 0.5,
    radiusRatio: 0.5,
    children: [{ id: "a", direction: { x: 1, y: 1, z: 0 }, offset: 1 }],
    directionJitter: 0,
    lengthJitter: 0,
    gravitropism: 0,
  },
  growth: { stage: 1, onset: 0 },
  pruning: { kind: "none" },
  foliage: null,
  budget: { maxBranches: 1, maxLeaves: 0 },
};

/** One member at `anchor` with unit scale and no yaw. */
function bed(
  id: string,
  anchor: IAutoMoviePlantingCluster["anchor"] = { x: 0, y: 0, z: 0 },
): IAutoMoviePlantingCluster {
  return {
    id,
    domain: "stem",
    count: 1,
    anchor,
    extent: { x: 0, z: 0 },
    seed: 2,
    minSpacing: 0,
    attempts: 1,
    scale: { min: { x: 1, y: 1, z: 1 }, max: { x: 1, y: 1, z: 1 } },
    yawJitter: 0,
  };
}

function install(
  partial: Partial<IAutoMoviePlantingInstallation> = {},
): IAutoMoviePlantingInstallation {
  return {
    id: "pot",
    environment: "house",
    space: "room",
    cluster: "bed",
    kind: "potted",
    support: { kind: "boundary", boundary: "wall" },
    branchMaterial: null,
    leafMaterial: null,
    irrigation: null,
    ...partial,
  };
}

function props(
  partial: Partial<IAutoMovieValidatePlantingInstallations.IProps> = {},
): IAutoMovieValidatePlantingInstallations.IProps {
  return {
    environment: environment(),
    installations: [install()],
    clusters: [bed("bed")],
    domains: [stem],
    ...partial,
  };
}

function refusals(validation: IAutoMovieConstraintValidation): [string, string][] {
  return validation.success
    ? []
    : validation.errors.map((v) => [v.path, v.expected]);
}

/** A 4 m x 4 m pond over the room floor whose free surface stands at `level`. */
function pond(level: number): IAutoMovieFluidDomain {
  return {
    version: 1,
    id: "pond",
    units: "meter",
    grid: { columns: 1, rows: 1, cellX: 4, cellZ: 4, origin: { x: -2, y: 0, z: -2 } },
    solver: {
      fixedStepDuration: 0.01,
      gravity: 9.8,
      drag: 0,
      dryDepth: 0.001,
      referenceDepth: 1,
      maxSteps: 100,
    },
    boundaries: { xMin: "wall", xMax: "wall", zMin: "wall", zMax: "wall" },
    bed: [0],
    depth: [level],
    solid: [false],
    sources: [],
    drains: [],
    sprays: [],
  };
}

test("admits a resolved installation whose canopy stays in its room", () => {
  assert.deepEqual(validatePlantingInstallations(props()), { success: true, value: null });
});

test("reports the first canopy corner that leaves the room", () => {
  // The canopy box is [-0.05, 0.05] x [0, 1] x [-0.05, 0.05]; with x and y
  // nested outside z, the first corner above a 0.5 m ceiling is (-0.05, 1, -0.05).
  assert.deepEqual(
    validatePlantingInstallations(props({ environment: environment(0.5) })),
    {
      success: false,
      value: null,
      errors: [
        {
          domain: "constraint",
          kind: "type",
          path: "$input.installations[0].cluster",
          expected: 'member "bed#0" reaches outside space "room"',
          reason: 'member "bed#0" reaches outside space "room"',
          fix: "Use a value for $input.installations[0].cluster that meets the requirement (member \"bed#0\" reaches outside space \"room\")",
          value: { x: -0.05, y: 1, z: -0.05 },
          severity: "error",
        },
      ],
    },
  );
});

test("skips the canopy inspection for a space without a volume", () => {
  assert.deepEqual(
    validatePlantingInstallations(
      props({ environment: environment(0.5), installations: [install({ space: "yard" })] }),
    ),
    { success: true, value: null },
  );
});

test("re-paths nested recipe and cluster findings and refuses duplicates", () => {
  assert.deepEqual(
    refusals(
      validatePlantingInstallations(
        props({
          domains: [stem, { ...stem, seed: 0.5 }],
          clusters: [bed("bed"), { ...bed("bed"), count: 0, domain: "fern" }],
          installations: [],
        }),
      ),
    ),
    [
      ["$input.domains[1].id", 'planting recipe id "stem" is duplicated'],
      ["$input.domains[1].seed", "planting seed must be a safe integer"],
      ["$input.clusters[1].id", 'planting cluster id "bed" is duplicated'],
      ["$input.clusters[1].count", "member count must be an integer within [1, 10000]"],
      ["$input.clusters[1].domain", 'planting recipe "fern" was not supplied with this binding'],
    ],
  );
});

test("refuses references that do not resolve in the environment", () => {
  assert.deepEqual(
    refusals(
      validatePlantingInstallations(
        props({
          installations: [
            install({
              environment: "barn",
              space: "attic",
              support: { kind: "element", element: "trellis" },
              irrigation: {
                port: "hose",
                demandLitresPerDay: 0,
                medium: "potable",
                fluidDomain: null,
              },
            }),
            install({
              id: "pot",
              cluster: "missing",
              support: { kind: "surface", surface: "floor" },
            }),
            install({ id: "sill", support: { kind: "boundary", boundary: "fence" } }),
          ],
        }),
      ),
    ),
    [
      [
        "$input.installations[0].environment",
        'planting installation must cite its owning built environment "house"',
      ],
      [
        "$input.installations[0].space",
        'logical space "attic" does not resolve in built environment "house"',
      ],
      [
        "$input.installations[0].support.element",
        'support element "trellis" does not resolve in built environment "house"',
      ],
      [
        "$input.installations[0].irrigation.port",
        'irrigation port "hose" does not resolve in built environment "house"',
      ],
      [
        "$input.installations[0].irrigation.demandLitresPerDay",
        "irrigation demand must be strictly positive",
      ],
      ["$input.installations[1].id", 'planting installation id "pot" is duplicated'],
      [
        "$input.installations[1].support.surface",
        'support patch "floor" does not resolve in built environment "house"',
      ],
      [
        "$input.installations[1].cluster",
        'planting cluster "missing" was not supplied with this binding',
      ],
      [
        "$input.installations[2].support.boundary",
        'support boundary "fence" does not resolve in built environment "house"',
      ],
      [
        "$input.installations[2].cluster",
        'planting cluster "bed" is already placed by installation "pot"',
      ],
    ],
  );
});

test("refuses a green wall carried by a floor patch", () => {
  assert.deepEqual(
    refusals(
      validatePlantingInstallations(
        props({
          installations: [
            install({ kind: "green-wall", support: { kind: "surface", surface: "floor" } }),
          ],
        }),
      ),
    ),
    [
      [
        "$input.installations[0].support.surface",
        'support patch "floor" does not resolve in built environment "house"',
      ],
      [
        "$input.installations[0].support",
        "a green wall must be trained against a boundary or an element, not carried by a floor patch",
      ],
    ],
  );
});

test("binds aquatic planting, and only it, to a supplied fluid domain", () => {
  const irrigation = {
    port: "tap",
    demandLitresPerDay: 1,
    medium: "pond" as const,
    fluidDomain: "pond",
  };
  assert.deepEqual(
    refusals(
      validatePlantingInstallations(
        props({
          clusters: [bed("bed"), bed("reeds"), bed("lilies")],
          installations: [
            install({ kind: "aquatic" }),
            install({ id: "planter", cluster: "reeds", irrigation }),
            install({ id: "pond-edge", cluster: "lilies", kind: "aquatic", irrigation }),
          ],
        }),
      ),
    ),
    [
      [
        "$input.installations[0].irrigation",
        "aquatic planting must cite the fluid domain its roots stand in",
      ],
      ["$input.installations[1].irrigation.fluidDomain", "only aquatic planting may cite a fluid domain"],
      [
        "$input.installations[1].irrigation.fluidDomain",
        'fluid domain "pond" was not supplied with this binding',
      ],
      [
        "$input.installations[2].irrigation.fluidDomain",
        'fluid domain "pond" was not supplied with this binding',
      ],
    ],
  );
});

test("refuses an aquatic member rooted above, or beside, the free surface", () => {
  const aquatic: IAutoMoviePlantingInstallation = install({
    kind: "aquatic",
    irrigation: { port: "tap", demandLitresPerDay: 1, medium: "pond", fluidDomain: "pond" },
  });
  assert.deepEqual(
    validatePlantingInstallations(
      props({ installations: [aquatic], clusters: [bed("bed", { x: 0, y: 0.5, z: 0 })], fluidDomains: [pond(0.25)] }),
    ),
    {
      success: false,
      value: null,
      errors: [
        {
          domain: "constraint",
          kind: "range",
          path: "$input.installations[0].irrigation.fluidDomain",
          expected: 'aquatic member "bed#0" is rooted above the free surface of "pond" at 0.25',
          reason: 'aquatic member "bed#0" is rooted above the free surface of "pond" at 0.25',
          fix: "Use a value for $input.installations[0].irrigation.fluidDomain that meets the requirement (aquatic member \"bed#0\" is rooted above the free surface of \"pond\" at 0.25)",
          value: 0.5,
          overshoot: 0.25,
          severity: "error",
        },
      ],
    },
  );
  assert.deepEqual(
    validatePlantingInstallations(
      props({ installations: [aquatic], clusters: [bed("bed", { x: 0, y: 0.5, z: 0 })], fluidDomains: [pond(0.5)] }),
    ),
    { success: true, value: null },
  );
  const beside: IAutoMovieFluidDomain = {
    ...pond(1),
    grid: { ...pond(1).grid, origin: { x: 1, y: 0, z: 1 } },
  };
  assert.deepEqual(
    refusals(
      validatePlantingInstallations(
        props({ installations: [aquatic], fluidDomains: [beside] }),
      ),
    ),
    [
      [
        "$input.installations[0].irrigation.fluidDomain",
        'fluid domain "pond" states no free surface under member "bed#0"',
      ],
    ],
  );
});

test("inspects no arrangement for an invalid cluster", () => {
  assert.deepEqual(
    refusals(
      validatePlantingInstallations(
        props({ environment: environment(0.5), clusters: [{ ...bed("bed"), attempts: 0 }] }),
      ),
    ),
    [["$input.clusters[0].attempts", "placement attempts must be an integer within [1, 64]"]],
  );
});
