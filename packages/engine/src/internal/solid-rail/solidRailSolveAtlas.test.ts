import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidAtlas, IAutoMovieSolidBody, IAutoMovieSolidRailSolve, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidBodyCreate } from "../solid-body/solidBodyCreate";
import { solidBodyMergeAtlas } from "../solid-body/solidBodyMergeAtlas";
import { solidRailSolveAtlas } from "./solidRailSolveAtlas";

type Vec3 = [number, number, number];

/*
 * A cylinder of radius R about y split along the curve y = g(v) into a sheet
 * (face 0, its start cycle the polygon of g) and a band below it (face 1).
 */
const R: number = 10;
const g = (v: number): number => 5 * Math.cos(v);
const sheet: IAutoMovieSolidSurface = {
  name: "sheet",
  orientation: 1,
  domain: [-20, 20],
  period: 2 * Math.PI,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
    success: true,
    value: {
      p: [R * Math.cos(v), u, R * Math.sin(v)],
      u: [0, 1, 0],
      v: [-R * Math.sin(v), 0, R * Math.cos(v)],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [-R * Math.cos(v), 0, -R * Math.sin(v)],
    },
  }),
};
const band: IAutoMovieSolidSurface = {
  name: "band",
  orientation: 1,
  domain: [-20, 0],
  period: 2 * Math.PI,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
    success: true,
    value: {
      p: [R * Math.cos(v), g(v) + u, R * Math.sin(v)],
      u: [0, 1, 0],
      v: [-R * Math.sin(v), -5 * Math.sin(v), R * Math.cos(v)],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [-R * Math.cos(v), -5 * Math.cos(v), -R * Math.sin(v)],
    },
  }),
};
const n: number = 24;
const phases: number[] = Array.from({ length: n }, (_: unknown, k: number): number => (2 * Math.PI * k) / n);
const next = (k: number): number => (k + 1 < n ? phases[k + 1]! : 2 * Math.PI);

function atlas(): IAutoMovieSolidAtlas {
  const body: IAutoMovieSolidBody.IBody = solidBodyCreate("sagitta", [
    { surface: sheet, stations: [-20, 20], phases },
    { surface: band, stations: [-20, 0], phases },
  ]);
  body.faces[0]!.cycles.push({
    kind: "start",
    vertices: phases.map((_: number, k: number): number => k),
    chart: phases.map((v: number): [number, number] => [g(v), v]),
    neighbours: phases.map((v: number, k: number) => ({
      face: 1,
      from: [0, v] satisfies [number, number],
      to: [0, next(k)] satisfies [number, number],
    })),
    along: (v: number) => ({ success: true, value: g(v) }),
  });
  body.faces[1]!.cycles.push({
    kind: "end",
    vertices: phases.map((_: number, k: number): number => k),
    chart: phases.map((v: number): [number, number] => [0, v]),
    neighbours: phases.map((v: number, k: number) => ({
      face: 0,
      from: [g(v), v] satisfies [number, number],
      to: [g(next(k)), next(k)] satisfies [number, number],
    })),
  });
  return solidBodyMergeAtlas(body).atlas;
}

describe("solidRailSolveAtlas", () => {
  test("agrees with an independent chord sagitta from starts on either face", () => {
    const host: IAutoMovieSolidAtlas = atlas();
    // Mid-cell between two polygon vertices the exact curve dips below the chord by the sagitta.
    const h: number = (2 * Math.PI) / n;
    const star: number = Math.PI + h / 2;
    const chord: number = (g(Math.PI) + g(Math.PI + h)) / 2;
    const root: number = g(star) + 0.7 * (chord - g(star));
    const width: number = 0.25;
    assert(chord > root && root > g(star), "premise");
    const from: Vec3 = [R * Math.cos(star), root - width, R * Math.sin(star)];
    const m: Vec3 = [-Math.sin(star), 0, Math.cos(star)];
    // The section point lies a width above `from` on the sheet, or as far below the curve on the band.
    const roots: { face: number; u: number }[] = [
      { face: 0, u: root },
      { face: 1, u: root - 2 * width - g(star) },
    ];
    for (const [face, u] of [
      [0, root + 0.1],
      [0, root + 0.3],
      [1, -0.1],
      [1, -0.05],
    ] satisfies [number, number][]) {
      const report: IAutoMovieSolidRailSolve.IAtlasReport = { reason: "", numbers: {} };
      const out = solidRailSolveAtlas(host, face, [u, star], from, m, [0, 1, 0], width, 40, 1e-12, 4, report);
      assert(
        out !== null &&
          roots.some((r: { face: number; u: number }): boolean => r.face === out.face && Math.abs(out.chart[0] - r.u) <= 1e-9) &&
          Math.abs(out.chart[1] - star) <= 1e-9,
        `face ${face} u ${u} ${report.reason}`,
      );
    }
  });

  test("refuses no chord and no plane, and reports the visited face", () => {
    const host: IAutoMovieSolidAtlas = atlas();
    const report: IAutoMovieSolidRailSolve.IAtlasReport = { reason: "", numbers: {} };
    assert.equal(solidRailSolveAtlas(host, 0, [1, 0], [0, 0, 0], [1, 0, 0], [0, 1, 0], 0, 40, 1e-12, 4, report), null);
    assert.deepEqual(report, { reason: "no positive chord or no section plane", numbers: { visit0: 0 } });
    assert.equal(solidRailSolveAtlas(host, 0, [1, 0], [0, 0, 0], [0, 0, 0], [0, 1, 0], 1, 40, 1e-12, 4), null);
  });
});
