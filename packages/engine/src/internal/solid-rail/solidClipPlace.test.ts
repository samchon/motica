import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidBody, IAutoMovieSolidClip, IAutoMovieSolidCycle, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidBodyCreate } from "../solid-body/solidBodyCreate";
import { solidClipPlace } from "./solidClipPlace";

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

function crossing(vertex: number, u: number, v: number): IAutoMovieSolidClip.IRailPoint {
  return { vertex, phase: 0, faces: [0, 1], chart: new Map<number, [number, number]>([[0, [u, v]], [1, [u, v]]]) };
}

describe("solidClipPlace", (): void => {
  test("a crossing already on a trim returns that trim and position", (): void => {
    const body: IAutoMovieSolidBody.IBody = flatBody(true);
    const before: string = JSON.stringify(body.faces[0]!.cycles[0]);
    const placed = solidClipPlace(body, 0, crossing(2, 10, 1));
    assert.ok(placed !== null);
    assert.equal(placed[0], body.faces[0]!.cycles[0]);
    assert.equal(placed[1], 2);
    assert.equal(JSON.stringify(body.faces[0]!.cycles[0]), before);
  });

  test("splits the nearest trim segment at the crossing's foot", (): void => {
    const body: IAutoMovieSolidBody.IBody = flatBody(true);
    const placed = solidClipPlace(body, 0, crossing(9, 8, 0));
    assert.ok(placed !== null);
    const [cycle, k] = placed;
    assert.equal(k, 1);
    assert.deepEqual(cycle.vertices, [0, 9, 1, 2, 3]);
    assert.deepEqual(cycle.chart, [[8, -1], [8, 0], [8, 1], [10, 1], [10, -1]]);
    assert.deepEqual(cycle.neighbours.slice(0, 2), [
      { face: 1, from: [8, -1], to: [8, 0] },
      { face: 1, from: [8, 0], to: [8, 1] },
    ] satisfies IAutoMovieSolidCycle.INeighbour[]);
    assert.equal(cycle.neighbours.length, 5);
  });

  test("snaps a crossing within chart-scaled rounding onto the trim", (): void => {
    const body: IAutoMovieSolidBody.IBody = flatBody(true);
    const point: IAutoMovieSolidClip.IRailPoint = crossing(9, 8 + 2 ** -38, 0.5);
    solidClipPlace(body, 0, point);
    assert.deepEqual(point.chart.get(0), [8, 0.5]);
    assert.deepEqual(body.faces[0]!.cycles[0]!.chart[1], [8, 0.5]);
  });

  test("a face without trims has nowhere to place the crossing", (): void => {
    assert.equal(solidClipPlace(flatBody(false), 0, crossing(9, 8, 0)), null);
  });
});
