import { AutoMovieEngineViewSection } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyTree,
  IAutoMovieHumanGlutealParent,
  IAutoMovieHumanMassPart,
  IAutoMovieHumanMassSource,
  IAutoMovieLoftContract,
  IAutoMovieSolidSurface,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { humanMassPartDefine } from "./humanMassPartDefine";
import { humanBodyTreeMassFold } from "../body-tree/humanBodyTreeMassFold";
import { humanMassSourceSeed } from "../mass-source/humanMassSourceSeed";

const refused: IAutoMovieGeometryError = {
  domain: "geometry",
  kind: "surface",
  severity: "error",
  path: "$input.parent",
  value: [0, 0],
  expected: "An interior station on the host.",
  reason: "The parent section is absent at this station.",
  fix: "Move the centre inside the host.",
};
const edge: IAutoMovieGeometryError = {
  ...refused,
  severity: "warning",
  reason: "The centre is near the host boundary.",
};

function mass(jet: IAutoMovieSolidSurface["jet"]): IAutoMovieHumanMassPart.IInput {
  return {
    name: "patch",
    host: { name: "plane", orientation: 1, jet },
    centre: [0, 0],
    up: [0, 1, 0],
    lateral: [0, 0, -1],
    footprint: [4, 4, 4, 4],
    amplitude: 10,
    profile: [{ at: 0.5, shares: [0.8, 0.8, 0.8, 0.8] }],
    shoulder: AutoMovieEngineViewSection.ELLIPSE,
    order: 16,
    samples: 16,
    gap: 1,
  };
}

function plane(): ReturnType<IAutoMovieSolidSurface["jet"]> {
  return {
    success: true,
    warnings: [edge],
    value: {
      p: [0, 0, 0], u: [0, 1, 0], v: [0, 0, 1],
      uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
    },
  };
}

test("a missing parent preserves the original observation and every refusal", (): void => {
  const absent: IAutoMovieGeometryError = { ...refused, path: "$input.normal" };
  const result: IAutoMovieHumanMassPart.IDefinition = humanMassPartDefine(
    mass((): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: false, value: null, warnings: [edge], errors: [refused, absent],
    })),
  );
  assert.equal(result.part, null);
  assert.equal(result.view, null);
  const findings: IAutoMovieGeometryError[] = [];
  for (const diagnostic of result.diagnostics)
    findings.push(...(diagnostic.findings ?? []));
  assert.deepEqual(findings, [edge, refused, absent]);
  assert.equal(findings[1], refused);
});

test("a parent warning permits the complete mass definition", (): void => {
  const result: IAutoMovieHumanMassPart.IDefinition = humanMassPartDefine(mass(plane));
  assert.ok(result.part);
  assert.ok(result.view);
  assert.deepEqual(result.diagnostics[0]?.findings, [edge]);
  assert.equal(result.part.stations.at(-1), 11);
});

/** A plane one millimetre above the embedded root, sampled along the lower guide. */
function parentConnection(chord: IAutoMovieHumanGlutealParent.IParent["chord"]): IAutoMovieHumanMassSource.IConnection {
  return {
    wall: [0, 0, 0],
    normal: [1, 0, 0],
    amplitude: 10,
    root: [-1, 0, 0],
    embed: 1,
    rootInterval: [-2, 0],
    parent: { parts: [], sources: [], chord },
    contact(): ReturnType<IAutoMovieHumanMassSource.IConnection["contact"]> {
      throw new Error("A fold uses its original parent chord.");
    },
  };
}

const fold: IAutoMovieHumanBodyTree.IFold = {
  part: { type: "source", name: "patch", source: "patch" },
  partFace: "patch",
  hostFace: "plane",
  search: { phase: Math.PI, from: 0, to: 1 },
  radius: 1,
  cap: 1,
};

test("a refused source seed reaches the fold with its original parent findings", (): void => {
  const massConnection: IAutoMovieHumanMassSource.IConnection = parentConnection(
    (): ReturnType<IAutoMovieHumanGlutealParent.IParent["chord"]> => ({
      success: false, value: null, warnings: [edge], errors: [refused],
    }),
  );
  const result: IAutoMovieHumanMassPart.IDefinition = humanMassPartDefine(mass(plane));
  assert.ok(result.part);
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  assert.equal(humanBodyTreeMassFold(fold, [{
    name: "patch", result: { ...result, massConnection, loft: null },
  }], diagnostics), null);
  assert.equal(diagnostics.length, 2);
  assert.equal(diagnostics[0]?.findings?.[0], edge);
  assert.equal(diagnostics[1]?.findings?.[0], refused);
  assert.equal(diagnostics[1]?.producer, "fold.patch");
});

test("a warning at the first chord survives the parent exit search and its fold", (): void => {
  const result: IAutoMovieHumanMassPart.IDefinition = humanMassPartDefine(mass(plane));
  assert.ok(result.part);
  let reads: number = 0;
  const massConnection: IAutoMovieHumanMassSource.IConnection = parentConnection(
    (): ReturnType<IAutoMovieHumanGlutealParent.IParent["chord"]> => ({
      success: true,
      value: [{
        front: { owner: "host", station: 0, phase: 0, x: 0 },
        back: { owner: "host", station: 0, phase: Math.PI, x: -2 },
      }],
      ...(reads++ === 0 ? { warnings: [edge] } : {}),
    }),
  );
  const seed: ReturnType<typeof humanMassSourceSeed> = humanMassSourceSeed(result.part, massConnection);
  assert.ok(seed.success);
  assert.ok(Math.abs(seed.value.part.station - 1) <= 1e-9);
  assert.equal(seed.warnings?.[0], edge);
  reads = 0;
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  const resolved: ReturnType<typeof humanBodyTreeMassFold> = humanBodyTreeMassFold(fold, [{
    name: "patch", result: { ...result, massConnection, loft: null },
  }], diagnostics);
  assert.equal(resolved?.hostFace, "host");
  assert.deepEqual(resolved?.sourceSeed, seed.value);
  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0]?.findings?.[0], edge);
});

test("mass transfer retains the warning and chord refusal at the original root", (): void => {
  const observation: IAutoMovieGeometryError = { ...edge, path: "$input.chord" };
  const result: IAutoMovieHumanMassPart.IDefinition = humanMassPartDefine({
    ...mass(plane),
    connection: {
      wall: [0, 0, 0],
      normal: [1, 0, 0],
      amplitude: 10,
      root: [-1, 0, 0],
      embed: 1,
      rootInterval: [-2, 0],
      parent: {
        parts: [],
        sources: [],
        chord(): ReturnType<IAutoMovieHumanGlutealParent.IParent["chord"]> {
          return { success: false, value: null, warnings: [observation], errors: [refused] };
        },
      },
      contact(): ReturnType<IAutoMovieHumanMassSource.IConnection["contact"]> {
        throw new Error("The original root must query the parent directly.");
      },
    },
  });
  assert.equal(result.part, null);
  assert.equal(result.view, null);
  assert.equal(result.massConnection, undefined);
  const findings: IAutoMovieGeometryError[] = [];
  for (const diagnostic of result.diagnostics)
    findings.push(...(diagnostic.findings ?? []));
  assert.deepEqual(findings, [edge, observation, refused]);
  assert.equal(findings[2], refused);
});
