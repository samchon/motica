import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieFluidDomain,
  IAutoMovieFluidSpray,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { validateFluidDomain } from "./validateFluidDomain";

const jet: IAutoMovieFluidSpray = {
  id: "jet",
  column: 0,
  row: 0,
  rate: 2,
  lifetime: 1,
  speed: 4,
  direction: { x: 0, y: 1, z: 0 },
  spread: 0.5,
  size: 0.02,
  seed: 7,
  maxParticles: 10,
  lodDistance: 5,
};

/** A stable 2 x 1 pond: Courant 0.1 sqrt(10 * 0.1) sqrt(2) < 1. */
function pond(partial: Partial<IAutoMovieFluidDomain> = {}): IAutoMovieFluidDomain {
  return {
    version: 1,
    id: "pond",
    units: "meter",
    grid: { columns: 2, rows: 1, cellX: 1, cellZ: 1, origin: { x: 0, y: 0, z: 0 } },
    solver: {
      fixedStepDuration: 0.1,
      gravity: 10,
      drag: 0,
      dryDepth: 0,
      referenceDepth: 0.1,
      maxSteps: 10,
    },
    boundaries: { xMin: "wall", xMax: "open", zMin: "wall", zMax: "wall" },
    bed: [0, 0],
    depth: [0.1, 0],
    solid: [false, false],
    sources: [{ id: "tap", column: 0, row: 0, flowRate: 1, start: 0, end: null }],
    drains: [{ id: "plug", column: 1, row: 0, flowRate: 1, sillLevel: 0, start: 0, end: 1 }],
    sprays: [jet],
    ...partial,
  };
}

function refusals(validation: IAutoMovieConstraintValidation): [string, string][] {
  return validation.success
    ? []
    : validation.errors.map((v) => [v.path, v.expected]);
}

test("admits a stable, consistent domain", () => {
  assert.deepEqual(validateFluidDomain({ domain: pond() }), { success: true, value: null });
});

test("refuses lattice counts and sizes, then the arrays they size", () => {
  assert.deepEqual(
    refusals(
      validateFluidDomain({
        domain: pond({
          grid: { columns: 1.5, rows: 0, cellX: 0, cellZ: -1, origin: { x: 0, y: 0, z: 0 } },
        }),
      }),
    ),
    [
      ["$input.grid.columns", "grid columns must be an integer within [1, Infinity]"],
      ["$input.grid.rows", "grid rows must be an integer within [1, Infinity]"],
      ["$input.grid.cellX", "cell size x must be > 0, but was 0"],
      ["$input.grid.cellZ", "cell size z must be > 0, but was -1"],
      ["$input.bed", "bed must hold exactly one value per cell (0), but held 2"],
      ["$input.depth", "depth must hold exactly one value per cell (0), but held 2"],
      ["$input.solid", "solid must hold exactly one value per cell (0), but held 2"],
      // Column 0 still lies in [0, columns - 1] = [0, 0.5]; the drain's 1 does not.
      ["$input.sources[0].row", "cell row must be an integer within [0, -1]"],
      ["$input.drains[0].column", "cell column must be an integer within [0, 0.5]"],
      ["$input.drains[0].row", "cell row must be an integer within [0, -1]"],
      ["$input.sprays[0].row", "cell row must be an integer within [0, -1]"],
    ],
  );
});

test("refuses a lattice over the cell budget with the excess as overshoot", () => {
  const validation = validateFluidDomain({
    domain: pond({ grid: { columns: 65_537, rows: 1, cellX: 1, cellZ: 1, origin: { x: 0, y: 0, z: 0 } } }),
  });
  assert.ok(validation.success === false);
  assert.deepEqual(validation.errors[0], {
    domain: "constraint",
    reason: "fluid lattice must hold at most 65536 cells, but declared 65537",
    fix: "Use a value for $input.grid that meets the requirement (fluid lattice must hold at most 65536 cells, but declared 65537)",
    kind: "range",
    path: "$input.grid",
    expected: "fluid lattice must hold at most 65536 cells, but declared 65537",
    value: 65_537,
    overshoot: 1,
    severity: "error",
  });
});

test("refuses solver scalars and an unstable step with its Courant excess", () => {
  const unstable = validateFluidDomain({
    domain: pond({
      solver: { fixedStepDuration: 1, gravity: 10, drag: -1, dryDepth: -1, referenceDepth: 0.1, maxSteps: 0 },
    }),
  });
  assert.ok(unstable.success === false);
  assert.deepEqual(
    unstable.errors.map((v) => [v.path, v.expected]),
    [
      ["$input.solver.drag", "drag must be >= 0, but was -1"],
      ["$input.solver.dryDepth", "dry depth must be >= 0, but was -1"],
      ["$input.solver.maxSteps", "max steps must be an integer within [1, 100000]"],
      [
        "$input.solver.fixedStepSeconds",
        `the explicit shallow-water step is stable only while dt·sqrt(g·referenceDepth)·sqrt(1/dx² + 1/dz²) <= 1, but the Courant number is ${Math.SQRT2}`,
      ],
    ],
  );
  assert.deepEqual(unstable.errors.slice(0, 3).map((v) => v.overshoot), [
    undefined,
    undefined,
    undefined,
  ]);
  assert.ok(Math.abs(unstable.errors[3]!.overshoot! - (Math.SQRT2 - 1)) <= 1e-15);
});

test("skips the Courant comparison while an operand is nonpositive", () => {
  assert.deepEqual(
    refusals(
      validateFluidDomain({
        domain: pond({
          solver: { fixedStepDuration: 0, gravity: 10, drag: 0, dryDepth: 0, referenceDepth: 0.1, maxSteps: 10 },
        }),
      }),
    ),
    [["$input.solver.fixedStepSeconds", "fixed step must be > 0, but was 0"]],
  );
});

test("refuses depths outside [0, referenceDepth] and water in a solid cell", () => {
  assert.deepEqual(
    refusals(
      validateFluidDomain({
        domain: pond({ depth: [0.2, 0.05], solid: [false, true], drains: [], sources: [], sprays: [] }),
      }),
    ),
    [
      ["$input.depth[0]", "water depth must be within [0, 0.1], but was 0.2"],
      ["$input.depth[1]", "a solid cell must hold no water"],
    ],
  );
});

test("refuses duplicate ids, solid sites, negative rates and inverted windows", () => {
  assert.deepEqual(
    refusals(
      validateFluidDomain({
        domain: pond({
          solid: [false, true],
          depth: [0.1, 0],
          sources: [
            { id: "tap", column: 0, row: 0, flowRate: 1, start: 0, end: null },
            { id: "tap", column: 1, row: 0, flowRate: -1, start: 2, end: 1 },
          ],
          drains: [],
          sprays: [],
        }),
      }),
    ),
    [
      ["$input.sources[1].id", 'source id "tap" is duplicated'],
      ["$input.sources[1]", "cell (1, 0) is solid and cannot host a declared source, drain, or spray"],
      ["$input.sources[1].flowRate", "source flow rate must be >= 0, but was -1"],
      ["$input.sources[1].end", "activity end must be strictly after its start (2), but was 1"],
    ],
  );
});

test("refuses each spray field outside its interval and a zero direction", () => {
  assert.deepEqual(
    refusals(
      validateFluidDomain({
        domain: pond({
          sprays: [
            {
              ...jet,
              rate: 0,
              lifetime: 0,
              speed: -1,
              spread: 2,
              size: 0,
              lodDistance: 0,
              maxParticles: 0,
              direction: { x: 0, y: 0, z: 0 },
            },
          ],
        }),
      }),
    ),
    [
      ["$input.sprays[0].rate", "spray rate must be > 0, but was 0"],
      ["$input.sprays[0].lifetime", "spray lifetime must be > 0, but was 0"],
      ["$input.sprays[0].speed", "spray speed must be >= 0, but was -1"],
      ["$input.sprays[0].spread", "spray spread must be within [0, 1], but was 2"],
      ["$input.sprays[0].size", "spray particle size must be > 0, but was 0"],
      ["$input.sprays[0].lodDistance", "spray LOD distance must be > 0, but was 0"],
      ["$input.sprays[0].maxParticles", "spray particle cap must be an integer within [1, 4096]"],
      ["$input.sprays[0].direction", "spray direction must be a non-zero vector"],
    ],
  );
});
