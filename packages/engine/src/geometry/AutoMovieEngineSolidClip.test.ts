import { readGeometryFailureReason } from "../internal/geometry-result/readGeometryFailureReason";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { requireGeometryValue } from "../internal/test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type {
  IAutoMovieResult,
  IAutoMovieSolidBody,
  IAutoMovieSolidClip,
  IAutoMovieSolidCycle,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidBody, AutoMovieEngineSolidClip } from "../index";
import {
  ConstructionBlendFixture as Fixture,
} from "../internal/test/engine/construction/ConstructionBlendFixture";

/** Read a flat chart directly in millimetres, with either face orientation. */
function sheet(name: string, orientation: 1 | -1): IAutoMovieSolidSurface {
  return {
    name,
    orientation,
    domain: [6, 12],
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [u, v, 0],
        u: [1, 0, 0],
        v: [0, 1, 0],
        uu: [0, 0, 0],
        uv: [0, 0, 0],
        vv: [0, 0, 0],
      },
    }),
  };
}

/** Make opposite faces whose optional shared rectangle has a seam at u=8. */
function body(shared: boolean): IAutoMovieSolidBody.IBody {
  const result: IAutoMovieSolidBody.IBody = AutoMovieEngineSolidBody.create(
    "flat seam",
    [sheet("front", 1), sheet("back", -1)].map(
      (surface: IAutoMovieSolidSurface): IAutoMovieSolidBody.IFaceInput => ({
        surface,
        stations: [6, 12],
        phases: [-1, 1],
      }),
    ),
  );
  if (shared) {
    result.mesh.positions.push(8, -1, 0, 8, 1, 0, 10, 1, 0, 10, -1, 0);
    result.faces.forEach((face: IAutoMovieSolidBody.IFace, index: number) => {
      const chart: [number, number][] = [
        [8, -1],
        [8, 1],
        [10, 1],
        [10, -1],
      ];
      face.cycles.push({
        kind: "island",
        vertices: [0, 1, 2, 3],
        chart,
        neighbours: chart.map(
          (
            from: [number, number],
            k: number,
          ): IAutoMovieSolidCycle.INeighbour => ({
            face: 1 - index,
            from,
            to: chart[(k + 1) % chart.length]!,
          }),
        ),
      });
    });
  }
  return result;
}

/** Check snapping at the exact interior foot in both charts. */
function verifySnap(): void {
  const solid: IAutoMovieSolidBody.IBody = body(true);
  const lifted: number = 8 + 2 ** -38;
  solid.mesh.positions.push(lifted, -0.5, 0, 9, 0, 0, lifted, 0.5, 0, 9, 0, 0);
  const first: IAutoMovieSolidClip.IRailPoint = {
    vertex: 4,
    phase: 0,
    faces: [1, 0],
    chart: new Map<number, [number, number]>([
      [0, [lifted, -0.5]],
      [1, [lifted, -0.5]],
    ]),
  };
  const last: IAutoMovieSolidClip.IRailPoint = {
    vertex: 6,
    phase: Math.PI,
    faces: [0, 1],
    chart: new Map<number, [number, number]>([
      [0, [lifted, 0.5]],
      [1, [lifted, 0.5]],
    ]),
  };
  const rail: IAutoMovieSolidClip.IRailPoint[] = [
    first,
    {
      vertex: 5,
      phase: Math.PI / 2,
      faces: [0],
      chart: new Map<number, [number, number]>([[0, [9, 0]]]),
    },
    last,
    {
      vertex: 7,
      phase: (3 * Math.PI) / 2,
      faces: [1],
      chart: new Map<number, [number, number]>([[1, [9, 0]]]),
    },
  ];
  assert.equal(AutoMovieEngineSolidClip.trim(solid, rail, 2, "island").success, true, "trim crosses both faces");
  for (const point of [first, last])
    for (const face of [0, 1])
      assert.ok(point.chart.get(face)?.[0] === 8, "interior foot snaps exactly to u=8");
}

describe("AutoMovieEngineSolidClip", (): void => {
  /**
   * `AutoMovieEngineSolidClip.rail` lists the host rail of a join and `trim` cuts
   * the host faces along it.
   *
   * Fixture (`ConstructionBlendFixture`, millimetres): a beam of radius 30 mm
   * (face 0) and a post of radius 15 mm (face 1) merged once with rails 6 mm
   * wide, 48 blend columns; the rail lies wholly on the beam, a hole.
   *
   * Scenarios:
   *
   * 1. `rail` returns 48 points, one per column, each on the beam alone (face 0), at
   *    the phases 2 pi k / 48.
   * 2. Each rail point lies on the beam and stands where the mesh vertex of that
   *    point stands: the beam surface read at its chart (station, phase) is the
   *    vertex's position, and its distance from the beam's axis is 30 mm.
   * 3. The first point is (21, 0, 30): 6 mm beyond the post's radius 15 along the
   *    beam, on its top line.
   * 4. With the blend face appended to the body, `trim` of that rail on the blend
   *    face succeeds (null) and cuts exactly one cycle of kind "hole" into the
   *    beam through the rail's 48 vertices in order, with 48 chart points and 48
   *    neighbours, and none into the post or the blend face.
   * 5. With the post standing on the junction of two beams continued end to end,
   *    rail returns 50 points: 48 columns and the two crossings from one beam to
   *    the other, at the phases pi / 2 and 3 pi / 2. Each crossing names both
   *    beams, and its two charts evaluate to one point on the junction (x = 0),
   *    30 mm from the axis; 24 points lie on the left beam alone.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names rail point placement, host-only hole trimming and crossing both continued beams.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the blend body, obtains the rail, reads its host charts and trims through the returned rail vertices, including the two-beam fixture.
   * @evidence contracts/development/testing.md#independent-expectations The beam radius is 30 mm, and its first point is 15 + 6 mm along the beam. The junction adds two crossing phases beyond the original 48 columns.
   */
  test("`AutoMovieEngineSolidClip.rail` lists the host rail of a join and `trim` cuts the host faces along it", (): void => {
    const fixture: Fixture.IFixture = Fixture.create();
    const readRail: IAutoMovieResult<IAutoMovieSolidClip.IRailPoint[], IAutoMovieGeometryError, null> =
      AutoMovieEngineSolidClip.rail(
        fixture.body,
        fixture.join,
        fixture.blend,
        fixture.index,
        fixture.count,
      );
    if (!readRail.success) throw new Error(`rail: ${readGeometryFailureReason(readRail)}`);
    const rail: IAutoMovieSolidClip.IRailPoint[] = readRail.value;
    assert.equal(rail.length, 48, "points");
    rail.forEach((point: IAutoMovieSolidClip.IRailPoint, k: number): void => {
      assert.deepEqual(point.faces, [0], `faces ${k}`);
      assert.ok(nclose(point.phase, (2 * Math.PI * k) / 48, 1e-12), `phase ${k}`);
      const chart: [number, number] = point.chart.get(0)!;
      const at: number[] = requireGeometryValue(fixture.body.faces[0]!.surface.jet(
        chart[0],
        chart[1],
      )).p;
      const vertex: number[] = fixture.body.mesh.positions.slice(
        3 * point.vertex,
        3 * point.vertex + 3,
      );
      assert.deepEqual(at, vertex, `vertex ${k}`);
      assert.ok(nclose(Math.hypot(at[1]!, at[2]!), 30, 0.05), `on the beam ${k}`);
    });
    const first: number[] = requireGeometryValue(fixture.body.faces[0]!.surface.jet(
      rail[0]!.chart.get(0)![0],
      rail[0]!.chart.get(0)![1],
    )).p;
    assert.ok(nclose(first[0]!, 21, 1e-6), "first x");
    assert.ok(nclose(first[1]!, 0, 1e-6), "first y");
    assert.ok(nclose(first[2]!, 30, 1e-6), "first z");

    fixture.body.faces.push({
      surface: fixture.surface,
      stations: [0, fixture.blend.length],
      phases: Array.from(
        { length: fixture.count },
        (_: unknown, k: number): number => (2 * Math.PI * k) / fixture.count,
      ),
      cycles: [],
    });
    assert.equal(AutoMovieEngineSolidClip.trim(
        fixture.body,
        rail,
        2,
        fixture.blend.host.kind,
      ).success, true, "trim");
    assert.equal(fixture.body.faces[0]!.cycles.length, 1, "beam cycles");
    const cycle = fixture.body.faces[0]!.cycles[0]!;
    assert.equal(cycle.kind, "hole", "kind");
    assert.deepEqual(cycle.vertices, rail.map((point: IAutoMovieSolidClip.IRailPoint): number => point.vertex), "vertices");
    assert.equal(cycle.chart.length, 48, "chart points");
    assert.equal(cycle.neighbours.length, 48, "neighbours");
    assert.equal(fixture.body.faces[1]!.cycles.length, 0, "post cycles");
    assert.equal(fixture.body.faces[2]!.cycles.length, 0, "blend cycles");
    // 5. A rail across two faces.
    const across: Fixture.IFixture = Fixture.create(true);
    const readCrossing: IAutoMovieResult<IAutoMovieSolidClip.IRailPoint[], IAutoMovieGeometryError, null> =
      AutoMovieEngineSolidClip.rail(
        across.body,
        across.join,
        across.blend,
        across.index,
        across.count,
      );
    if (!readCrossing.success)
      throw new Error(`rail across: ${readGeometryFailureReason(readCrossing)}`);
    const crossing: IAutoMovieSolidClip.IRailPoint[] = readCrossing.value;
    assert.equal(crossing.length, 50, "across points");
    const forks: IAutoMovieSolidClip.IRailPoint[] = crossing.filter(
      (point: IAutoMovieSolidClip.IRailPoint): boolean =>
        point.faces.length === 2,
    );
    assert.equal(forks.length, 2, "two crossings");
    assert.ok(nclose(forks[0]!.phase, Math.PI / 2, 1e-9), "first crossing phase");
    assert.ok(nclose(forks[1]!.phase, (3 * Math.PI) / 2, 1e-9), "second crossing phase");
    for (const fork of forks) {
      const where: number[][] = [...fork.chart.entries()].map(
        ([face, chart]: [number, [number, number]]): number[] =>
          requireGeometryValue(across.body.faces[face]!.surface.jet(chart[0], chart[1])).p,
      );
      assert.deepEqual([...fork.chart.keys()].sort(
          (left: number, right: number): number => left - right,
        ), [0, 1], "both faces");
      assert.ok(where[0]!.every((x: number, k: number): boolean =>
          nclose(x, where[1]![k]!, 1e-6),
        ), "same point from both faces");
      assert.ok(nclose(where[0]![0]!, 0, 1e-6), "on the junction");
      assert.ok(nclose(Math.hypot(where[0]![1]!, where[0]![2]!), 30, 0.05), "on the beam");
    }
    assert.equal(crossing.filter(
        (point: IAutoMovieSolidClip.IRailPoint): boolean =>
          point.faces.length === 1 && point.faces[0] === 0,
      ).length, 24, "left beam alone between the crossings");
    // 6. The trim of that rail across the two faces' shared ring.
    const ring = across.body.faces.map(
      (face: { cycles: { kind: string; vertices: number[] }[] }): number =>
        face.cycles[0]?.vertices.length ?? 0,
    );
    assert.deepEqual(ring, [64, 64, 0], "shared ring before");
    across.body.faces.push({
      surface: across.surface,
      stations: [0, across.blend.length],
      phases: Array.from(
        { length: across.count },
        (_: unknown, k: number): number => (2 * Math.PI * k) / across.count,
      ),
      cycles: [],
    });
    assert.equal(AutoMovieEngineSolidClip.trim(
        across.body,
        crossing,
        3,
        across.blend.host.kind,
      ).success, true, "trim across");
    const left = across.body.faces[0]!.cycles;
    const right = across.body.faces[1]!.cycles;
    assert.deepEqual([left.length, right.length], [1, 1], "one cycle each");
    assert.deepEqual([left[0]!.kind, right[0]!.kind], ["end", "start"], "kinds");
    assert.deepEqual([
        left[0]!.vertices.length,
        left[0]!.chart.length,
        left[0]!.neighbours.length,
      ], [75, 75, 75], "sizes");
    assert.deepEqual([
        right[0]!.vertices.length,
        right[0]!.chart.length,
        right[0]!.neighbours.length,
      ], [75, 75, 75], "right sizes");
    function faces(
      cycle: { neighbours: { face: number }[] },
      face: number,
    ): number {
      return cycle.neighbours.filter(
        (neighbour: { face: number }): boolean => neighbour.face === face,
      ).length;
    }
    assert.deepEqual([faces(left[0]!, 1), faces(left[0]!, 3)], [50, 25], "left neighbours");
    assert.deepEqual([faces(right[0]!, 0), faces(right[0]!, 3)], [50, 25], "right neighbours");
    assert.deepEqual([across.body.faces[2]!.cycles.length, across.body.faces[3]!.cycles.length], [0, 0], "post and blend untouched");
    const shared: number[] = left[0]!.vertices.filter((vertex: number): boolean =>
      right[0]!.vertices.includes(vertex),
    );
    assert.equal(shared.length, 51, "shared vertices");
    for (const fork of forks)
      assert.deepEqual([
          left[0]!.vertices.includes(fork.vertex),
          right[0]!.vertices.includes(fork.vertex),
        ], [true, true], `crossing ${fork.vertex} in both`);
  });

  /**
   * `rail` settles an interval where neither face reads the rail. `trim` places a
   * crossing onto both charts before keeping the cut.
   *
   * Scenarios:
   *
   * 1. Touching world points cross without a declared shared seam.
   * 2. Separated ends 1 mm apart cross along the closest shared seam. Their chord
   *    distance is exactly zero. The opposite edge is 2 mm away, and the flat
   *    chart makes the sagitta zero.
   * 3. Separated ends without a shared seam refuse the crossing.
   * 4. A chart point at u=8 plus 2^-38 has enough chart-scaled rounding slack to
   *    snap exactly to the seam's u=8, despite exceeding the unscaled slack.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names touching and separated seam cases, shared-chart placement and scaled snapping.
   * @evidence contracts/development/testing.md#behavioral-verification Builds the actual rail across several distinct chart arrangements and reads admitted crossing coordinates or a refusal.
   * @evidence contracts/development/testing.md#independent-expectations The authored chord is zero at the shared seam, while the opposite edge is 2 mm away. The flat chart has zero sagitta. The perturbation is within the scaled rounding allowance.
   */
  test("`rail` settles an interval where neither face reads the rail", (): void => {
    type Join = Parameters<typeof AutoMovieEngineSolidClip.rail>[1];
    type Columns = Parameters<typeof AutoMovieEngineSolidClip.rail>[2];
    const quarter: number = Math.PI / 4;
    for (const [name, shared, ends, accepted] of [
      [
        "touching world points",
        false,
        [
          [7, 0],
          [7, 0],
        ],
        true,
      ],
      [
        "nearest shared seam",
        true,
        [
          [8, -0.5],
          [8, 0.5],
        ],
        true,
      ],
      [
        "neither crossing premise",
        false,
        [
          [7, -0.5],
          [7, 0.5],
        ],
        false,
      ],
    ] satisfies [
      string,
      boolean,
      [[number, number], [number, number]],
      boolean,
    ][]) {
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
      const columns: Columns = {
        seed: 0,
        host: { chart: ends, faces: [0, 1] },
        across: [
          [1, 0],
          [1, 0],
        ],
      };
      const rail: IAutoMovieResult<IAutoMovieSolidClip.IRailPoint[], IAutoMovieGeometryError, null> =
        AutoMovieEngineSolidClip.rail(body(shared), join, columns, [0, 1], 2);
      if (!accepted) {
        assert.ok(!rail.success && readGeometryFailureReason(rail).includes("no rail at t"), name);
        continue;
      }
      if (!rail.success) throw new Error(`${name}: ${readGeometryFailureReason(rail)}`);
      assert.deepEqual(rail.value.map(({ faces }) => faces), [[0], [0, 1], [1], [1, 0]], name);
    }
    verifySnap();
  });
});
