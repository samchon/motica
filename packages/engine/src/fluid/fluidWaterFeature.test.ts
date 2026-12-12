import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  AutoMovieViolationKind,
  IAutoMovieFluidDomain,
  IAutoMovieConstraintValidation,
  IAutoMovieWaterFeature,
} from "@automovie/interface";

import { basinEnvironment } from "../internal/test/motions/basinEnvironment";
import { createFluidBindingPondDomain as pondDomain } from "../internal/test/engine/createFluidBindingPondDomain";
import { createNotchedFluidBasinEnvironment as notchedEnvironment } from "../internal/test/engine/createNotchedFluidBasinEnvironment";
import { createVolumeLessFluidBasinEnvironment as withoutCells } from "../internal/test/engine/createVolumeLessFluidBasinEnvironment";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { AutoMovieEngineFluid } from "./AutoMovieEngineFluid";

// The atrium pond bound to the basin and coping identities, with shallow
// overrides; supplied lists and nested values stay borrowed.
function waterFeature(overrides: Partial<IAutoMovieWaterFeature> = {}): IAutoMovieWaterFeature {
  return {
    id: "atrium-pond",
    environment: "atrium",
    space: "atrium-basin",
    domain: "basin",
    kind: "pond",
    mode: "simulated",
    boundaries: ["coping"],
    material: null,
    ...overrides,
  };
}

/** Validate the default feature against one domain in an environment. */
function bind(domain: IAutoMovieFluidDomain, environment = basinEnvironment()): IAutoMovieConstraintValidation {
  return AutoMovieEngineFluid.validateWaterFeatures({ environment, features: [waterFeature()], domains: [domain] });
}

/** Assert each expected violation kind is reported at its path. */
function reports(result: IAutoMovieConstraintValidation, expected: [AutoMovieViolationKind, string][]): void {
  for (const [kind, path] of expected) assert.ok(hasViolation(result, kind, path), `${kind} at ${path}`);
}

/** A 4 x 4 pond lattice of half-metre cells cornered at the given origin. */
function lattice(origin: IAutoMovieFluidDomain["grid"]["origin"], cellX: number = 0.5): IAutoMovieFluidDomain["grid"] {
  return { columns: 4, rows: 4, cellX, cellZ: 0.5, origin };
}

const FEATURE = "$input.features[0].domain";

describe("AutoMovieEngineFluid.validateWaterFeatures", () => {
  it("admits a pond bound to a real space with a bounding rim", () => {
    assert.ok(bind(pondDomain()).success);
  });

  it("refuses every repeated name that does not resolve to what it claims", () => {
    const names = AutoMovieEngineFluid.validateWaterFeatures({
      environment: basinEnvironment(),
      features: [
        waterFeature({ id: "foreign", environment: "somewhere-else" }),
        waterFeature({ id: "ghost-space", space: "no-such-room" }),
        waterFeature({ id: "ghost-domain", domain: "no-such-domain" }),
        waterFeature({ id: "ghost-rim", boundaries: ["no-such-rim"] }),
        waterFeature({ id: "wrong-rim", boundaries: ["elsewhere"] }),
      ],
      domains: [pondDomain()],
    });
    reports(names, [
      ["type", "$input.features[0].environment"],
      ["type", "$input.features[1].space"],
      ["type", "$input.features[2].domain"],
      ["type", "$input.features[3].boundaries[0]"],
      ["type", "$input.features[4].boundaries[0]"],
    ]);
  });

  it("enforces identity across features, rims and domains", () => {
    const domain = pondDomain();
    const identity = AutoMovieEngineFluid.validateWaterFeatures({
      environment: basinEnvironment(),
      features: [
        waterFeature({ id: "first" }),
        waterFeature({ id: "twin" }),
        waterFeature({ id: "twin" }),
        waterFeature({ id: "double-rim", boundaries: ["coping", "coping"] }),
        waterFeature({ id: "blank-material", material: "  " }),
        waterFeature({ id: "named-material", material: "water-glass" }),
      ],
      domains: [domain, { ...domain }],
    });
    reports(identity, [
      ["type", "$input.features[2].id"],
      ["type", "$input.features[3].boundaries[1]"],
      ["type", "$input.domains[1].id"],
    ]);
    assert.ok(!hasViolation(identity, "type", "$input.features[5].material"));
  });

  it("carries a domain's own refusals, including the Courant overshoot", () => {
    reports(bind(pondDomain({ depth: new Array<number>(16).fill(-1) })), [["range", "$input.domains[0].depth[0]"]]);
    const unstable = bind(
      pondDomain({
        solver: { fixedStepDuration: 1, gravity: 8, drag: 0, dryDepth: 0, referenceDepth: 2, maxSteps: 100 },
      }),
    );
    // 1 s * sqrt(8 * 2) * sqrt(1/0.25 + 1/0.25) = 4 sqrt(8), one past the limit of 1.
    assert.ok(!unstable.success);
    assert.ok(
      unstable.errors.some(
        (item): boolean =>
          item.path === "$input.domains[0].solver.fixedStepSeconds" &&
          item.kind === "range" &&
          item.severity === "error" &&
          nclose(item.overshoot ?? -1, 4 * Math.sqrt(8) - 1, 1e-9),
      ),
    );
  });

  it("places the lattice inside its basin, unless the basin states no volume", () => {
    const away = pondDomain({ grid: lattice({ x: 100, y: 0, z: 0 }) });
    reports(bind(away), [["type", FEATURE]]);
    assert.ok(bind(away, withoutCells()).success);
    // A domain unsound on its own terms is reported, not also placed.
    const unsound = bind(pondDomain({ depth: new Array<number>(16).fill(-1), grid: lattice({ x: 100, y: 0, z: 0 }) }));
    reports(unsound, [["range", "$input.domains[0].depth[0]"]]);
    assert.ok(!hasViolation(unsound, "type", FEATURE));
  });

  it("checks every bed centre, not only the lattice corners", () => {
    // Centres at -0.5, 0, 0.5 on a flat bed between floor -1 and ceiling 4.
    const flat = pondDomain({
      grid: { columns: 3, rows: 3, cellX: 0.5, cellZ: 0.5, origin: { x: -0.75, y: 0, z: -0.75 } },
      bed: new Array<number>(9).fill(0),
      depth: new Array<number>(9).fill(0.25),
      solid: new Array<boolean>(9).fill(false),
    });
    assert.ok(bind(flat).success);
    const raised = { ...flat, bed: flat.bed.map((height: number, i: number): number => (i === 4 ? 100 : height)) };
    reports(bind(raised), [["type", FEATURE]]);

    // Centres -0.75..0.75 bridge the notch between two convex halves; -1.75..-1 sit in the west half.
    reports(bind(pondDomain({ grid: lattice({ x: -1, y: 0, z: -1 }) }), notchedEnvironment()), [["type", FEATURE]]);
    assert.ok(bind(pondDomain({ grid: lattice({ x: -1.875, y: 0, z: -1 }, 0.25) }), notchedEnvironment()).success);
  });
});

describe("AutoMovieEngineFluid.lowerWaterFeature", () => {
  it("lowers one frame with the state, surface and spray of the same step", () => {
    const domain = pondDomain();
    const still = AutoMovieEngineFluid.lowerWaterFeature({ feature: waterFeature({ mode: "static" }), domain, time: 4 });
    const solved = AutoMovieEngineFluid.lowerWaterFeature({
      feature: waterFeature({ mode: "simulated" }),
      domain,
      time: 4,
      cameraDistance: 0,
    });
    const flowing = AutoMovieEngineFluid.lowerWaterFeature({ feature: waterFeature({ mode: "flowing" }), domain, time: 4 });
    assert.equal(still.state.step, 0);
    assert.ok(Object.is(still.state.sourceVolume, 0));
    const step: number = Math.round(4 / domain.solver.fixedStepDuration);
    assert.deepEqual(
      [solved.state.step, flowing.state.step, solved.surface.step, solved.spray.step, solved.feature],
      [step, step, step, step, "atrium-pond"],
    );
    assert.ok(solved.state.sourceVolume > 0);
    assert.ok(solved.surface.bounds !== null);
    assert.ok(nclose(solved.surface.bounds.max.y, Math.max(...solved.state.depth), 1e-12));
    assert.ok(solved.spray.particles.length > 0);
  });

  it("names the feature, its domain and the supplied domain when they differ", () => {
    const domain = pondDomain();
    const elsewhere: string = `${domain.id}-elsewhere`;
    assert.throws(
      () => AutoMovieEngineFluid.lowerWaterFeature({ feature: waterFeature({ domain: elsewhere }), domain, time: 4 }),
      (error: unknown): boolean =>
        error instanceof Error &&
        ["atrium-pond", elsewhere, domain.id].every((fragment: string): boolean => error.message.includes(fragment)),
    );
  });
});
