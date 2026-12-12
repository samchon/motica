import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  AutoMovieViolationKind,
  IAutoMovieFluidDomain,
  IAutoMovieFluidDrain,
  IAutoMovieFluidSource,
  IAutoMovieFluidSpray,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { flatBasin } from "../internal/test/motions/flatBasin";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import {
  AutoMovieEngineFluid,
  AutoMovieEngineFluidMaxCells,
  AutoMovieEngineFluidMaxFlows,
  AutoMovieEngineFluidMaxSprayParticles,
  AutoMovieEngineFluidMaxSprays,
  AutoMovieEngineFluidMaxSteps,
} from "../index";

/** A 4 x 4 basin a quarter metre deep with the given overrides. */
function basin(overrides: Partial<IAutoMovieFluidDomain> = {}): IAutoMovieFluidDomain {
  return flatBasin({ columns: 4, rows: 4, depth: 0.25, overrides });
}

/** A valid jet with the given overrides. */
function source(overrides: Partial<IAutoMovieFluidSource> = {}): IAutoMovieFluidSource {
  return { id: "jet", column: 1, row: 1, flowRate: 0.05, start: 0, end: null, ...overrides };
}

/** A valid return with the given overrides. */
function drain(overrides: Partial<IAutoMovieFluidDrain> = {}): IAutoMovieFluidDrain {
  return { id: "return", column: 2, row: 2, flowRate: 0.05, sillLevel: 0, start: 0, end: null, ...overrides };
}

/** A valid mist with the given overrides. */
function spray(overrides: Partial<IAutoMovieFluidSpray> = {}): IAutoMovieFluidSpray {
  return {
    id: "mist",
    column: 1,
    row: 1,
    rate: 8,
    lifetime: 1,
    speed: 2,
    direction: { x: 0, y: 1, z: 0 },
    spread: 0.25,
    size: 0.05,
    seed: 7,
    maxParticles: 64,
    lodDistance: 12,
    ...overrides,
  };
}

/** Validate a domain. */
function validate(domain: IAutoMovieFluidDomain): IAutoMovieConstraintValidation {
  return AutoMovieEngineFluid.validateFluidDomain({ domain });
}

/** Assert each expected violation kind is reported at its path. */
function reports(result: IAutoMovieConstraintValidation, expected: [AutoMovieViolationKind, string][]): void {
  for (const [kind, path] of expected) assert.ok(hasViolation(result, kind, path), `${kind} at ${path}`);
}

/** A 4 x 4 grid of unit cells under g = 8 and H = 2 stepping by dt. */
function unitGrid(dt: number): IAutoMovieFluidDomain {
  return basin({
    grid: { columns: 4, rows: 4, cellX: 1, cellZ: 1, origin: { x: 0, y: 0, z: 0 } },
    solver: { fixedStepDuration: dt, gravity: 8, drag: 0, dryDepth: 0, referenceDepth: 2, maxSteps: 100 },
  });
}

const STEP = "$input.solver.fixedStepSeconds";
const ORIGIN = { x: 0, y: 0, z: 0 };

describe("AutoMovieEngineFluid.validateFluidDomain", () => {
  it("admits a basin with a source, a drain and a spray", () => {
    assert.ok(validate(basin({ sources: [source()], drains: [drain()], sprays: [spray()] })).success);
  });

  it("refuses a fractional, empty, non-positive or unaffordable lattice", () => {
    reports(validate(basin({ grid: { columns: 2.5, rows: 0, cellX: 0, cellZ: -1, origin: ORIGIN } })), [
      ["type", "$input.grid.columns"],
      ["type", "$input.grid.rows"],
      ["range", "$input.grid.cellX"],
      ["range", "$input.grid.cellZ"],
    ]);
    assert.equal(AutoMovieEngineFluidMaxCells, 65_536);
    const cells: number = 300 * 300;
    reports(
      validate(
        basin({
          grid: { columns: 300, rows: 300, cellX: 1, cellZ: 1, origin: ORIGIN },
          bed: new Array<number>(cells).fill(0),
          depth: new Array<number>(cells).fill(0),
          solid: new Array<boolean>(cells).fill(false),
        }),
      ),
      [["range", "$input.grid"]],
    );
    // Both sides are safe integers; only their 2^60-cell product is past the budget.
    const overflowing = validate(basin({ grid: { columns: 2 ** 30, rows: 2 ** 30, cellX: 1, cellZ: 1, origin: ORIGIN } }));
    reports(overflowing, [["range", "$input.grid"]]);
    assert.ok(!hasViolation(overflowing, "type", "$input.grid.columns"));
    assert.ok(!hasViolation(overflowing, "type", "$input.grid.rows"));
  });

  it("refuses solver settings that are not physically usable", () => {
    reports(
      validate(
        basin({
          solver: {
            fixedStepDuration: 0,
            gravity: 0,
            drag: -1,
            dryDepth: -0.5,
            referenceDepth: 0,
            maxSteps: AutoMovieEngineFluidMaxSteps + 1,
          },
        }),
      ),
      [
        ["range", STEP],
        ["range", "$input.solver.gravity"],
        ["range", "$input.solver.drag"],
        ["range", "$input.solver.dryDepth"],
        ["range", "$input.solver.referenceDepth"],
        ["type", "$input.solver.maxSteps"],
      ],
    );
  });

  it("gates stability by the dimensionless Courant number on both sides", () => {
    // dt sqrt(gH) sqrt(1/dx^2 + 1/dz^2) = 4 sqrt(2) dt on the unit grid.
    const onLimit: number = 1 / (4 * Math.SQRT2);
    assert.ok(validate(unitGrid(onLimit)).success);
    reports(validate(unitGrid(onLimit * 2)), [["range", STEP]]);

    // The wave product overflows, but the finite number far above one is refused at the step.
    const large = validate(
      basin({
        solver: { fixedStepDuration: 0.015625, gravity: 1e200, drag: 0, dryDepth: 0, referenceDepth: 1e200, maxSteps: 100 },
      }),
    );
    reports(large, [["range", STEP]]);
    assert.ok(!hasViolation(large, "range", "$input.solver.gravity"));
    assert.ok(!hasViolation(large, "range", "$input.solver.referenceDepth"));

    const dry = flatBasin({ columns: 2, rows: 1, depth: 0 });
    const scaled: IAutoMovieFluidDomain = {
      ...dry,
      grid: { ...dry.grid, cellX: 1e-200, cellZ: 1 },
      solver: { ...dry.solver, gravity: 1e-200, referenceDepth: 1e-200 },
    };
    assert.ok(validate({ ...scaled, solver: { ...scaled.solver, fixedStepDuration: 1 / 8 } }).success);
    reports(validate({ ...scaled, solver: { ...scaled.solver, fixedStepDuration: 2 } }), [["range", STEP]]);
    reports(
      validate({
        ...dry,
        solver: {
          ...dry.solver,
          fixedStepDuration: Number.MAX_VALUE,
          gravity: Number.MAX_VALUE,
          referenceDepth: Number.MAX_VALUE,
        },
      }),
      [["range", STEP]],
    );
    // An infinite cell drops its axis from the sum: dt sqrt(gH) / dz = 2 > 1.
    const unbounded = validate({
      ...scaled,
      grid: { ...scaled.grid, cellX: Infinity },
      solver: { ...scaled.solver, fixedStepDuration: 2, gravity: 1, referenceDepth: 1 },
    });
    assert.ok(!hasViolation(unbounded, "range", "$input.grid.cellX"));
    reports(unbounded, [["range", STEP]]);
  });

  it("refuses state arrays of the wrong length, negative or too deep water and a wet pier", () => {
    const solid: boolean[] = new Array<boolean>(16).fill(false);
    solid[5] = true;
    reports(validate(basin({ bed: [0, 0, 0], depth: [-0.1, 99, 0.25, 0.25], solid })), [
      ["type", "$input.bed"],
      ["type", "$input.depth"],
      ["range", "$input.depth[0]"],
      ["range", "$input.depth[1]"],
    ]);
    reports(validate(basin({ solid, depth: new Array<number>(16).fill(0.25) })), [["type", "$input.depth[5]"]]);
    reports(validate(basin({ solid: [false] })), [["type", "$input.solid"]]);
  });

  it("refuses flows that repeat an id, leave the water, run backwards or exceed the budget", () => {
    const solid: boolean[] = new Array<boolean>(16).fill(false);
    solid[5] = true;
    reports(
      validate(
        basin({
          solid,
          sources: [
            source({ id: "first" }),
            source({ id: "jet" }),
            source({ id: "jet" }),
            source({ id: "off-lattice", column: 1.5 }),
            source({ id: "negative", column: -1 }),
            source({ id: "past-edge", column: 99 }),
            source({ id: "row-past-edge", row: 99 }),
            source({ id: "on-pier" }),
            source({ id: "backwards", flowRate: -1 }),
          ],
          drains: [
            drain({ id: "sill" }),
            drain({ id: "reverse", flowRate: -2 }),
            drain({ id: "backwards-window", start: 5, end: 1 }),
            drain({ id: "unstarted", start: -1 }),
          ],
        }),
      ),
      [
        ["type", "$input.sources[2].id"],
        ["type", "$input.sources[3].column"],
        ["type", "$input.sources[4].column"],
        ["type", "$input.sources[5].column"],
        ["type", "$input.sources[6].row"],
        ["type", "$input.sources[7]"],
        ["range", "$input.sources[8].flowRate"],
        ["range", "$input.drains[1].flowRate"],
        ["range", "$input.drains[2].end"],
        ["range", "$input.drains[3].start"],
      ],
    );
    reports(
      validate(
        basin({
          sources: Array.from({ length: AutoMovieEngineFluidMaxFlows + 1 }, (_, at) => source({ id: `jet-${at}` })),
          drains: Array.from({ length: AutoMovieEngineFluidMaxFlows + 1 }, (_, at) => drain({ id: `drain-${at}` })),
          sprays: Array.from({ length: AutoMovieEngineFluidMaxSprays + 1 }, (_, at) => spray({ id: `mist-${at}` })),
        }),
      ),
      [
        ["range", "$input.sources"],
        ["range", "$input.drains"],
        ["range", "$input.sprays"],
      ],
    );
  });

  it("refuses a spray that is not a bounded, launchable jet and admits a tiny finite axis", () => {
    reports(
      validate(
        basin({
          sprays: [
            spray({
              id: "broken",
              rate: 0,
              lifetime: 0,
              speed: -1,
              spread: 2,
              size: 0,
              lodDistance: 0,
              maxParticles: AutoMovieEngineFluidMaxSprayParticles + 1,
              direction: { x: 0, y: 0, z: 0 },
            }),
            spray({ id: "under", spread: -0.5, maxParticles: 0 }),
          ],
        }),
      ),
      [
        ["range", "$input.sprays[0].rate"],
        ["range", "$input.sprays[0].lifetime"],
        ["range", "$input.sprays[0].speed"],
        ["range", "$input.sprays[0].spread"],
        ["range", "$input.sprays[0].size"],
        ["range", "$input.sprays[0].lodDistance"],
        ["type", "$input.sprays[0].maxParticles"],
        ["type", "$input.sprays[0].direction"],
        ["range", "$input.sprays[1].spread"],
        ["type", "$input.sprays[1].maxParticles"],
      ],
    );
    assert.ok(validate(basin({ sprays: [spray({ direction: { x: 1e-200, y: 0, z: 0 } })] })).success);
  });
});
