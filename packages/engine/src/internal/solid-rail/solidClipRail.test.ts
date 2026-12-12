import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieSolidBody, IAutoMovieSolidClip, IAutoMovieSolidCycle, IAutoMovieSolidSurface, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { ConstructionBlendFixture as Fixture } from "../test/engine/construction/ConstructionBlendFixture";
import { solidBodyCreate } from "../solid-body/solidBodyCreate";
import { solidClipRail } from "./solidClipRail";

function near(actual: number, expected: number, tolerance: number): boolean {
  return Math.abs(actual - expected) <= tolerance;
}

function railOf(fixture: Fixture.IFixture): IAutoMovieSolidClip.IRailPoint[] {
  const read: IAutoMovieResult<IAutoMovieSolidClip.IRailPoint[], IAutoMovieGeometryError, null> = solidClipRail(fixture.body, fixture.join, fixture.blend, fixture.index, fixture.count);
  if (!read.success) throw new Error(`rail: ${readGeometryFailureReason(read)}`);
  return read.value;
}


// A flat chart read directly in millimetres, with either face orientation.
function sheet(name: string, orientation: 1 | -1): IAutoMovieSolidSurface {
  return {
    name,
    orientation,
    domain: [6, 12],
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [u, v, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
      },
    }),
  };
}

// Opposite faces whose optional shared rectangle has a seam at u = 8.
function flatBody(shared: boolean): IAutoMovieSolidBody.IBody {
  const result: IAutoMovieSolidBody.IBody = solidBodyCreate(
    "flat seam",
    [sheet("front", 1), sheet("back", -1)].map((surface: IAutoMovieSolidSurface): IAutoMovieSolidBody.IFaceInput => ({ surface, stations: [6, 12], phases: [-1, 1] })),
  );
  if (shared) {
    result.mesh.positions.push(8, -1, 0, 8, 1, 0, 10, 1, 0, 10, -1, 0);
    result.faces.forEach((face: IAutoMovieSolidBody.IFace, index: number): void => {
      const chart: [number, number][] = [[8, -1], [8, 1], [10, 1], [10, -1]];
      face.cycles.push({
        kind: "island",
        vertices: [0, 1, 2, 3],
        chart,
        neighbours: chart.map((from: [number, number], k: number): IAutoMovieSolidCycle.INeighbour => ({ face: 1 - index, from, to: chart[(k + 1) % chart.length]! })),
      });
    });
  }
  return result;
}

// Fixture (millimetres): a beam of radius 30 (face 0) and a post of radius 15
// (face 1) merged with rails 6 mm wide over 48 blend columns.
describe("solidClipRail", (): void => {
  test("lists one beam point per column at the column phases", (): void => {
    const fixture: Fixture.IFixture = Fixture.create();
    const rail: IAutoMovieSolidClip.IRailPoint[] = railOf(fixture);
    assert.equal(rail.length, 48);
    rail.forEach((point: IAutoMovieSolidClip.IRailPoint, k: number): void => {
      assert.deepEqual(point.faces, [0], `faces ${k}`);
      assert.ok(near(point.phase, (2 * Math.PI * k) / 48, 1e-12), `phase ${k}`);
      const chart: [number, number] = point.chart.get(0)!;
      const at: number[] = requireGeometryValue(fixture.body.faces[0]!.surface.jet(chart[0], chart[1])).p;
      assert.deepEqual(at, fixture.body.mesh.positions.slice(3 * point.vertex, 3 * point.vertex + 3), `vertex ${k}`);
      assert.ok(near(Math.hypot(at[1]!, at[2]!), 30, 0.05), `on the beam ${k}`);
    });
    // 6 mm beyond the post's radius 15 along the beam, on its top line.
    const first: number[] = requireGeometryValue(fixture.body.faces[0]!.surface.jet(rail[0]!.chart.get(0)![0], rail[0]!.chart.get(0)![1])).p;
    assert.ok(near(first[0]!, 21, 1e-6) && near(first[1]!, 0, 1e-6) && near(first[2]!, 30, 1e-6), JSON.stringify(first));
  });

  test("adds a point where the rail crosses from one beam to the next", (): void => {
    const across: Fixture.IFixture = Fixture.create(true);
    const crossing: IAutoMovieSolidClip.IRailPoint[] = railOf(across);
    assert.equal(crossing.length, 50);
    const forks: IAutoMovieSolidClip.IRailPoint[] = crossing.filter((point: IAutoMovieSolidClip.IRailPoint): boolean => point.faces.length === 2);
    assert.equal(forks.length, 2);
    assert.ok(near(forks[0]!.phase, Math.PI / 2, 1e-9));
    assert.ok(near(forks[1]!.phase, (3 * Math.PI) / 2, 1e-9));
    for (const fork of forks) {
      assert.deepEqual([...fork.chart.keys()].sort((a: number, b: number): number => a - b), [0, 1]);
      const where: number[][] = [...fork.chart.entries()].map(([face, chart]: [number, [number, number]]): number[] =>
        requireGeometryValue(across.body.faces[face]!.surface.jet(chart[0], chart[1])).p,
      );
      assert.ok(where[0]!.every((x: number, k: number): boolean => near(x, where[1]![k]!, 1e-6)), "same point from both faces");
      assert.ok(near(where[0]![0]!, 0, 1e-6), "on the junction");
      assert.ok(near(Math.hypot(where[0]![1]!, where[0]![2]!), 30, 0.05), "on the beam");
    }
    assert.equal(crossing.filter((point: IAutoMovieSolidClip.IRailPoint): boolean => point.faces.length === 1 && point.faces[0] === 0).length, 24);
  });

  test("settles an unread interval by touching points or the nearest shared seam", (): void => {
    type Join = Parameters<typeof solidClipRail>[1];
    type Columns = Parameters<typeof solidClipRail>[2];
    const quarter: number = Math.PI / 4;
    const cases: [string, boolean, [[number, number], [number, number]], boolean][] = [
      ["touching world points", false, [[7, 0], [7, 0]], true],
      ["nearest shared seam", true, [[8, -0.5], [8, 0.5]], true],
      ["neither crossing premise", false, [[7, -0.5], [7, 0.5]], false],
    ];
    for (const [name, shared, ends, accepted] of cases) {
      // Each face reads the rail only within a quarter turn of its own ends.
      const join: Join = {
        rail: (t: number): ReturnType<Join["rail"]> => {
          const phase: number = t % (2 * Math.PI);
          const face: 0 | 1 = phase < Math.PI ? 0 : 1;
          const within: number = phase - face * Math.PI;
          if (within >= quarter && within <= 3 * quarter)
            return { success: true, value: null };
          const hostFace: 0 | 1 = within < quarter ? face : face === 0 ? 1 : 0;
          const host: [number, number] = ends[hostFace];
          return { success: true, value: { hostFace, host, hostPoint: [host[0], host[1], 0] } };
        },
      };
      const columns: Columns = { seed: 0, host: { chart: ends, faces: [0, 1] }, across: [[1, 0], [1, 0]] };
      const rail: IAutoMovieResult<IAutoMovieSolidClip.IRailPoint[], IAutoMovieGeometryError, null> = solidClipRail(flatBody(shared), join, columns, [0, 1], 2);
      if (!accepted) {
        assert.ok(!rail.success && readGeometryFailureReason(rail).includes("no rail at t"), name);
        continue;
      }
      if (!rail.success) throw new Error(`${name}: ${readGeometryFailureReason(rail)}`);
      assert.deepEqual(rail.value.map(({ faces }: IAutoMovieSolidClip.IRailPoint): number[] => faces), [[0], [0, 1], [1], [1, 0]], name);
    }
  });

  test("preserves a refused crossing read without publishing any rail vertices", (): void => {
    const body = flatBody(true);
    const before = structuredClone(body.mesh);
    const failure = refuseGeometry("surface", "The receiving chart refused a rail point.", {
      path: "$host.faces[1]",
    });
    const result = solidClipRail(
      body,
      { rail: () => failure },
      {
        seed: 0,
        host: { chart: [[8, 0], [8, 0]], faces: [0, 1] },
        across: [[1, 0], [1, 0]],
      },
      [0, 1],
      2,
    );
    assert.deepEqual(result, failure);
    assert.deepEqual(body.mesh, before);
  });
});
