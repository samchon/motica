import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieConstructionState, IAutoMovieSolidBody, IAutoMovieSolidCycle, IAutoMovieSolidSurface } from "@automovie/interface";


import { snapConstructionState } from "./snapConstructionState";

describe("snapConstructionState", () => {
  const surface = (name: string): IAutoMovieSolidSurface => ({
    name,
    orientation: 1,
    jet: (): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: { p: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] } }),
  });
  const cycle = (): IAutoMovieSolidCycle.ICycle => ({
    kind: "end",
    vertices: [0, 1],
    chart: [
      [0, 0],
      [1, 0],
    ],
    neighbours: [{ face: 1, from: [0, 0], to: [1, 0] }],
  });
  const body = (): IAutoMovieSolidBody.IBody => ({
    name: "body",
    faces: [
      { surface: surface("a"), stations: [0, 1], phases: [0, 1], cycles: [cycle()] },
      { surface: surface("b"), stations: [0, 1], phases: [0, 1], cycles: [cycle()], inverted: true },
    ],
    mesh: { positions: [0, 0, 0, 1, 1, 1], coordinates: [0, 0, 0], indices: [0, 1, 0, 1], owners: [] },
    blends: [],
  });
  const state = (): IAutoMovieConstructionState.IState => ({
    faces: new Map([
      ["a", 0],
      ["b", 1],
    ]),
    chains: new Map(),
    chainList: [],
    chainSurfaces: [surface("a")],
    blendSurfaces: [],
    joins: [],
    trims: [],
    diagnostics: [],
    overrides: new Map(),
  });

  test("records every list's length and the face names", () => {
    const snapshot = snapConstructionState(body(), state());
    assert.equal(snapshot.faces, 2);
    assert.equal(snapshot.positions, 6);
    assert.equal(snapshot.coordinates, 3);
    assert.equal(snapshot.indices, 4);
    assert.equal(snapshot.owners, 0);
    assert.equal(snapshot.blends, 0);
    assert.deepEqual([...snapshot.names], ["a", "b"]);
    assert.equal(snapshot.chainSurfaces, 1);
    assert.deepEqual([snapshot.chainList, snapshot.blendSurfaces, snapshot.joins, snapshot.trims], [0, 0, 0, 0]);
  });

  test("reads absent optional lists as empty", () => {
    const snapshot = snapConstructionState(body(), state());
    assert.deepEqual([snapshot.profiles, snapshot.profileEnds, snapshot.fairs], [0, 0, 0]);
  });

  test("copies each face's cycles and inversion", () => {
    const solid: IAutoMovieSolidBody.IBody = body();
    const snapshot = snapConstructionState(solid, state());
    assert.deepEqual(snapshot.cycles, [[cycle()], [cycle()]]);
    assert.notEqual(snapshot.cycles[0]![0], solid.faces[0]!.cycles[0]);
    assert.deepEqual(snapshot.inverted, [undefined, true]);
  });
});
