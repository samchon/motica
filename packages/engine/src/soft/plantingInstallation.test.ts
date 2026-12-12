import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  AutoMovieViolationKind,
  IAutoMovieFluidDomain,
  IAutoMoviePlantingCluster,
  IAutoMoviePlantingDomain,
  IAutoMoviePlantingInstallation,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { plantingCluster } from "../internal/test/render/plantingCluster";
import { plantingInstallation } from "../internal/test/render/plantingInstallation";
import { plantingRecipe } from "../internal/test/render/plantingRecipe";
import { roomEnvironment } from "../internal/test/render/roomEnvironment";
import { AutoMovieEnginePlanting } from "./AutoMovieEnginePlanting";

type Irrigation = NonNullable<IAutoMoviePlantingInstallation["irrigation"]>;

/** A 4 x 4 pond, 1.5 m deep over a flat bed at y = -1, its corner at (-2, -2). */
function pond(overrides: Partial<IAutoMovieFluidDomain> = {}): IAutoMovieFluidDomain {
  return {
    version: 1,
    id: "atrium-pond",
    units: "meter",
    grid: { columns: 4, rows: 4, cellX: 1, cellZ: 1, origin: { x: -2, y: -1, z: -2 } },
    solver: { fixedStepDuration: 0.03125, gravity: 8, drag: 0, dryDepth: 0, referenceDepth: 2, maxSteps: 100 },
    boundaries: { xMin: "wall", xMax: "wall", zMin: "wall", zMax: "wall" },
    bed: new Array(16).fill(0),
    depth: new Array(16).fill(1.5),
    solid: new Array(16).fill(false),
    sources: [],
    drains: [],
    sprays: [],
    ...overrides,
  };
}

interface ICheck {
  installations?: IAutoMoviePlantingInstallation[];
  clusters?: IAutoMoviePlantingCluster[];
  domains?: IAutoMoviePlantingDomain[];
  fluidDomains?: IAutoMovieFluidDomain[];
  semantic?: boolean;
  ceiling?: number;
  half?: number;
}

function check(props: ICheck): IAutoMovieConstraintValidation {
  return AutoMovieEnginePlanting.validatePlantingInstallations({
    environment: roomEnvironment({ semantic: props.semantic, ceiling: props.ceiling, half: props.half }),
    installations: props.installations ?? [plantingInstallation()],
    clusters: props.clusters ?? [plantingCluster()],
    domains: props.domains ?? [plantingRecipe()],
    fluidDomains: props.fluidDomains,
  });
}

/** Assert each case is refused with its kind at its path. */
function refuses(cases: [string, ICheck, AutoMovieViolationKind, string][]): void {
  for (const [title, props, kind, path] of cases) assert.ok(hasViolation(check(props), kind, path), `${title}: ${kind} at ${path}`);
}

/** One installation with a patch. */
function installed(patch: Partial<IAutoMoviePlantingInstallation>): ICheck {
  return { installations: [plantingInstallation(patch)] };
}

/** An irrigation supply. */
function supply(patch: Partial<Irrigation>): Irrigation {
  return { port: "stand-pipe", demandLitresPerDay: 4, medium: "potable", fluidDomain: null, ...patch };
}

/** One fixed, unscaled, unturned member at the cluster's anchor. */
const SINGLE: Partial<IAutoMoviePlantingCluster> = {
  count: 1,
  extent: { x: 0, z: 0 },
  minSpacing: 0,
  yawJitter: 0,
  scale: { min: { x: 1, y: 1, z: 1 }, max: { x: 1, y: 1, z: 1 } },
};

describe("AutoMovieEnginePlanting.validatePlantingInstallations references and rules", () => {
  it("passes a complete installation with or without irrigation", () => {
    assert.ok(check({}).success);
    assert.ok(check(installed({ irrigation: null })).success);
  });

  it("names every broken reference", () => {
    refuses([
      ["environment", installed({ environment: "other" }), "type", "installations[0].environment"],
      ["space", installed({ space: "attic" }), "type", "installations[0].space"],
      ["surface", installed({ support: { kind: "surface", surface: "terrace" } }), "type", "installations[0].support.surface"],
      ["element", installed({ support: { kind: "element", element: "shelf" } }), "type", "installations[0].support.element"],
      ["boundary", installed({ kind: "green-wall", support: { kind: "boundary", boundary: "party-wall" } }), "type", "installations[0].support.boundary"],
      ["port", installed({ irrigation: supply({ port: "hydrant" }) }), "type", "installations[0].irrigation.port"],
      ["cluster", installed({ cluster: "absent" }), "type", "installations[0].cluster"],
      ["recipe", { clusters: [plantingCluster({ domain: "absent" })] }, "type", "clusters[0].domain"],
      ["repeated recipe", { domains: [plantingRecipe(), plantingRecipe()] }, "type", "domains[1].id"],
      ["repeated cluster", { clusters: [plantingCluster(), plantingCluster()] }, "type", "clusters[1].id"],
      ["repeated installation", { installations: [plantingInstallation(), plantingInstallation()] }, "type", "installations[1].id"],
      ["one cluster placed twice", { installations: [plantingInstallation(), plantingInstallation({ id: "roof-planting" })] }, "type", "installations[1].cluster"],
    ]);
    assert.ok(
      check({
        installations: [plantingInstallation(), plantingInstallation({ id: "roof-planting", cluster: "roof-bed" })],
        clusters: [plantingCluster(), plantingCluster({ id: "roof-bed" })],
      }).success,
    );
  });

  it("holds demand, wall training and water rules", () => {
    const wet: Irrigation = supply({ medium: "pond", fluidDomain: "atrium-pond" });
    refuses([
      ["no demand", installed({ irrigation: supply({ demandLitresPerDay: 0 }) }), "range", "installations[0].irrigation.demandLitresPerDay"],
      ["green wall on a floor", installed({ kind: "green-wall" }), "type", "installations[0].support"],
      ["aquatic without water", installed({ kind: "aquatic" }), "type", "installations[0].irrigation"],
      ["dry planting in a pond", { ...installed({ irrigation: wet }), fluidDomains: [pond()] }, "type", "installations[0].irrigation.fluidDomain"],
      ["unsupplied pond", installed({ kind: "aquatic", irrigation: wet }), "type", "installations[0].irrigation.fluidDomain"],
    ]);
    assert.ok(check(installed({ kind: "green-wall", support: { kind: "boundary", boundary: "window-wall" } })).success);
  });

  it("re-paths a recipe's or cluster's own refusal, an outgrown leaf cap included, without throwing", () => {
    refuses([
      ["recipe", { domains: [plantingRecipe({ structure: { ...plantingRecipe().structure, length: 0 } })] }, "range", "domains[0].structure.length"],
      ["cluster", { clusters: [plantingCluster({ count: 0 })] }, "type", "clusters[0].count"],
      [
        "leaf cap",
        { domains: [plantingRecipe({ foliage: { density: 4, minLevel: 1, size: { x: 0.05, y: 0.1, z: 0.05 }, scaleJitter: 0, rollJitter: 0 }, budget: { maxBranches: 64, maxLeaves: 2 } })] },
        "range",
        "domains[0].budget.maxLeaves",
      ],
    ]);
  });
});

describe("AutoMovieEnginePlanting.validatePlantingInstallations geometry", () => {
  /** An aquatic three-member cluster about an anchor in the pond. */
  const aquatic = (anchor: { x: number; y: number; z: number }, water: IAutoMovieFluidDomain = pond()): ICheck => ({
    ...installed({ kind: "aquatic", irrigation: supply({ medium: "pond", fluidDomain: "atrium-pond" }) }),
    clusters: [plantingCluster({ count: 3, anchor, extent: { x: 0.5, z: 0.5 } })],
    fluidDomains: [water],
  });

  it("roots aquatic members below the free surface and names a cell the pond does not state", () => {
    // The free surface is at y = 0.5.
    assert.ok(check(aquatic({ x: 0, y: 0, z: 0 })).success);
    refuses([
      ["above the surface", aquatic({ x: 0, y: 1, z: 0 }), "range", "installations[0].irrigation.fluidDomain"],
      ["past the last column", aquatic({ x: 5, y: 0, z: 0 }), "type", "installations[0].irrigation.fluidDomain"],
      ["past the last row", aquatic({ x: 0, y: 0, z: 5 }), "type", "installations[0].irrigation.fluidDomain"],
      ["a depth array that stops short", aquatic({ x: 0, y: 0, z: 0 }, pond({ depth: [] })), "type", "installations[0].irrigation.fluidDomain"],
    ]);
  });

  it("checks the grown canopy, not the root, and only where the space has a volume", () => {
    const upright: ICheck = { clusters: [plantingCluster(SINGLE)] };
    assert.ok(check({ ...upright, ceiling: 4 }).success);
    refuses([["crown through a 1 m ceiling", { ...upright, ceiling: 1 }, "type", "installations[0].cluster"]]);
    assert.ok(check({ ...upright, ceiling: 1, domains: [plantingRecipe({ growth: { stage: 0, onset: 0.25 } })] }).success, "dormant");
    const away: ICheck = { clusters: [plantingCluster({ anchor: { x: 40, y: 0, z: 0 }, count: 2 })] };
    refuses([["members outside the room", away, "type", "installations[0].cluster"]]);
    assert.ok(check({ ...away, semantic: true }).success);
  });

  it("measures stem radius and leaf-card width, scaled per axis, against the walls", () => {
    // A vertical trunk at x = 0 in a room of half-width 1/5, its cards unrolled.
    const recipe = (radius: number, width: number | null, stage: number = 1): IAutoMoviePlantingDomain =>
      plantingRecipe({
        structure: { ...plantingRecipe().structure, levels: 1, radius },
        growth: { stage, onset: 0 },
        foliage: width === null ? null : { density: 2, minLevel: 0, size: { x: width, y: 1 / 8, z: 1 / 16 }, scaleJitter: 0, rollJitter: 0 },
      });
    const fit = (domain: IAutoMoviePlantingDomain, xScale: number = 1, semantic: boolean = false): IAutoMovieConstraintValidation =>
      check({
        installations: [plantingInstallation({ irrigation: null })],
        clusters: [plantingCluster({ ...SINGLE, scale: { min: { x: xScale, y: 1, z: 1 }, max: { x: xScale, y: 1, z: 1 } } })],
        domains: [domain],
        half: 1 / 5,
        semantic,
      });
    const crosses = (result: IAutoMovieConstraintValidation): boolean => hasViolation(result, "type", "installations[0].cluster");
    assert.ok(crosses(fit(recipe(1 / 4, null))), "a 1/4 m stem");
    assert.ok(fit(recipe(1 / 8, null)).success, "a 1/8 m stem");
    assert.ok(crosses(fit(recipe(1 / 16, 1 / 2))), "a 1/2 m card on an inside trunk");
    assert.ok(fit(recipe(1 / 16, 1 / 4)).success, "a 1/4 m card");
    assert.ok(crosses(fit(recipe(1 / 16, 1 / 4), 2)), "the 1/4 m card doubled along x");
    assert.ok(fit(recipe(1 / 4, 1 / 2, 0)).success, "no growth, no volume");
    assert.ok(fit(recipe(1 / 4, 1 / 2), 1, true).success, "a semantic room");
  });
});

describe("AutoMovieEnginePlanting.lowerPlantingInstallation", () => {
  const lower = (patch: Partial<Parameters<typeof AutoMovieEnginePlanting.lowerPlantingInstallation>[0]>) =>
    AutoMovieEnginePlanting.lowerPlantingInstallation({ installation: plantingInstallation(), cluster: plantingCluster(), domain: plantingRecipe(), ...patch });

  it("derives one structure that every member instances", () => {
    const derived = lower({});
    assert.deepEqual([derived.installation, derived.analysis.kind, derived.analysis.status, derived.analysis.reason], ["lobby-planting", "planting", "derived", null]);
    assert.deepEqual([derived.plant?.branches.length, derived.arrangement?.placements.length], [7, 6]);
  });

  it("reports not-run with nothing drawn for an invalid record or a mismatched join", () => {
    // [patch, a reason it names, whether the arrangement is withheld too]
    const cases: [Partial<Parameters<typeof AutoMovieEnginePlanting.lowerPlantingInstallation>[0]>, string | null, boolean][] = [
      [{ domain: plantingRecipe({ structure: { ...plantingRecipe().structure, length: 0 } }) }, null, true],
      [{ cluster: plantingCluster({ count: 0 }) }, null, false],
      [
        { domain: plantingRecipe({ foliage: { density: 4, minLevel: 1, size: { x: 0.05, y: 0.1, z: 0.05 }, scaleJitter: 0, rollJitter: 0 }, budget: { maxBranches: 64, maxLeaves: 2 } }) },
        null,
        false,
      ],
      [{ cluster: plantingCluster({ domain: "ivy" }) }, 'grows recipe "ivy"', true],
      [{ installation: plantingInstallation({ cluster: "roof-bed" }) }, 'places cluster "roof-bed"', true],
    ];
    for (const [patch, reason, withheld] of cases) {
      const frame = lower(patch);
      assert.deepEqual([frame.analysis.status, frame.plant], ["not-run", null]);
      assert.ok(frame.analysis.reason !== null && frame.analysis.reason.includes(reason ?? ""));
      if (withheld) assert.equal(frame.arrangement, null);
    }
  });
});
