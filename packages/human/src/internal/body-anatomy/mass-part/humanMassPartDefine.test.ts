import { AutoMovieEngineViewSection } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanGlutealParent,
  IAutoMovieHumanMassPart,
  IAutoMovieHumanMassSource,
  IAutoMovieSolidSurface,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { humanMassPartDefine } from "./humanMassPartDefine";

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
