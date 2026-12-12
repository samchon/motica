import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidBody, IAutoMovieSolidClip, IAutoMovieSolidCycle, IAutoMovieSolidSurface, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { ConstructionBlendFixture as Fixture } from "../test/engine/construction/ConstructionBlendFixture";
import { solidBodyCreate } from "../solid-body/solidBodyCreate";
import { solidClipRail } from "./solidClipRail";
import { solidClipTrim } from "./solidClipTrim";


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

function railOf(fixture: Fixture.IFixture): IAutoMovieSolidClip.IRailPoint[] {
  const read: IAutoMovieResult<IAutoMovieSolidClip.IRailPoint[], IAutoMovieGeometryError, null> = solidClipRail(fixture.body, fixture.join, fixture.blend, fixture.index, fixture.count);
  if (!read.success) throw new Error(`rail: ${readGeometryFailureReason(read)}`);
  return read.value;
}

// Append the blend face the rail borders.
function appendBlend(fixture: Fixture.IFixture): void {
  fixture.body.faces.push({
    surface: fixture.surface,
    stations: [0, fixture.blend.length],
    phases: Array.from({ length: fixture.count }, (_: unknown, k: number): number => (2 * Math.PI * k) / fixture.count),
    cycles: [],
  });
}

function neighboursOn(cycle: IAutoMovieSolidCycle.ICycle, face: number): number {
  return cycle.neighbours.filter((neighbour: IAutoMovieSolidCycle.INeighbour): boolean => neighbour.face === face).length;
}

describe("solidClipTrim", (): void => {
  test("cuts one hole through the rail into the beam alone", (): void => {
    const fixture: Fixture.IFixture = Fixture.create();
    const rail: IAutoMovieSolidClip.IRailPoint[] = railOf(fixture);
    appendBlend(fixture);
    assert.equal(solidClipTrim(fixture.body, rail, 2, fixture.blend.host.kind).success, true);
    assert.equal(fixture.body.faces[0]!.cycles.length, 1);
    const cycle: IAutoMovieSolidCycle.ICycle = fixture.body.faces[0]!.cycles[0]!;
    assert.equal(cycle.kind, "hole");
    assert.deepEqual(cycle.vertices, rail.map((point: IAutoMovieSolidClip.IRailPoint): number => point.vertex));
    assert.equal(cycle.chart.length, 48);
    assert.equal(cycle.neighbours.length, 48);
    assert.equal(fixture.body.faces[1]!.cycles.length, 0);
    assert.equal(fixture.body.faces[2]!.cycles.length, 0);
  });

  test("splits a crossing rail into an end and a start cycle sharing the ring", (): void => {
    const across: Fixture.IFixture = Fixture.create(true);
    const crossing: IAutoMovieSolidClip.IRailPoint[] = railOf(across);
    const forks: IAutoMovieSolidClip.IRailPoint[] = crossing.filter((point: IAutoMovieSolidClip.IRailPoint): boolean => point.faces.length === 2);
    assert.deepEqual(across.body.faces.map((face): number => face.cycles[0]?.vertices.length ?? 0), [64, 64, 0]);
    appendBlend(across);
    assert.equal(solidClipTrim(across.body, crossing, 3, across.blend.host.kind).success, true);
    const left: IAutoMovieSolidCycle.ICycle[] = across.body.faces[0]!.cycles;
    const right: IAutoMovieSolidCycle.ICycle[] = across.body.faces[1]!.cycles;
    assert.deepEqual([left.length, right.length], [1, 1]);
    assert.deepEqual([left[0]!.kind, right[0]!.kind], ["end", "start"]);
    for (const cycle of [left[0]!, right[0]!]) assert.deepEqual([cycle.vertices.length, cycle.chart.length, cycle.neighbours.length], [75, 75, 75]);
    assert.deepEqual([neighboursOn(left[0]!, 1), neighboursOn(left[0]!, 3)], [50, 25]);
    assert.deepEqual([neighboursOn(right[0]!, 0), neighboursOn(right[0]!, 3)], [50, 25]);
    assert.deepEqual([across.body.faces[2]!.cycles.length, across.body.faces[3]!.cycles.length], [0, 0]);
    assert.equal(left[0]!.vertices.filter((vertex: number): boolean => right[0]!.vertices.includes(vertex)).length, 51);
    for (const fork of forks) assert.deepEqual([left[0]!.vertices.includes(fork.vertex), right[0]!.vertices.includes(fork.vertex)], [true, true]);
  });

  test("snaps a crossing within chart-scaled rounding onto the shared seam", (): void => {
    const solid: IAutoMovieSolidBody.IBody = flatBody(true);
    // 2^-38 beyond u = 8 exceeds the unscaled slack but not the chart-scaled one.
    const lifted: number = 8 + 2 ** -38;
    solid.mesh.positions.push(lifted, -0.5, 0, 9, 0, 0, lifted, 0.5, 0, 9, 0, 0);
    const first: IAutoMovieSolidClip.IRailPoint = { vertex: 4, phase: 0, faces: [1, 0], chart: new Map<number, [number, number]>([[0, [lifted, -0.5]], [1, [lifted, -0.5]]]) };
    const last: IAutoMovieSolidClip.IRailPoint = { vertex: 6, phase: Math.PI, faces: [0, 1], chart: new Map<number, [number, number]>([[0, [lifted, 0.5]], [1, [lifted, 0.5]]]) };
    const rail: IAutoMovieSolidClip.IRailPoint[] = [
      first,
      { vertex: 5, phase: Math.PI / 2, faces: [0], chart: new Map<number, [number, number]>([[0, [9, 0]]]) },
      last,
      { vertex: 7, phase: (3 * Math.PI) / 2, faces: [1], chart: new Map<number, [number, number]>([[1, [9, 0]]]) },
    ];
    assert.equal(solidClipTrim(solid, rail, 2, "island").success, true);
    for (const point of [first, last]) for (const face of [0, 1]) assert.equal(point.chart.get(face)?.[0], 8);
  });
});
