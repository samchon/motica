import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieConstructionState, IAutoMovieSolidBody, IAutoMovieSolidCycle, IAutoMovieSolidSurface } from "@automovie/interface";


import { restoreConstructionState } from "./restoreConstructionState";

describe("restoreConstructionState", () => {
  const surface = (name: string): IAutoMovieSolidSurface => ({
    name,
    orientation: 1,
    jet: (): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: { p: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] } }),
  });
  const cycle = (kind: IAutoMovieSolidCycle.ICycle["kind"]): IAutoMovieSolidCycle.ICycle => ({ kind, vertices: [0], chart: [[0, 0]], neighbours: [] });
  // The state after a failed node added face c, its chain, mesh rows and an inversion of face a.
  const grown = (): [IAutoMovieSolidBody.IBody, IAutoMovieConstructionState.IState] => [
    {
      name: "body",
      faces: [
        { surface: surface("a"), stations: [0], phases: [0], cycles: [cycle("hole")], inverted: true },
        { surface: surface("b"), stations: [0], phases: [0], cycles: [] },
        { surface: surface("c"), stations: [0], phases: [0], cycles: [] },
      ],
      mesh: { positions: [0, 0, 0, 1, 1, 1], coordinates: [0, 0, 0, 1, 1, 1], indices: [0, 1, 1], owners: [] },
      blends: [],
    },
    {
      faces: new Map([
        ["a", 0],
        ["b", 1],
        ["c", 2],
      ]),
      chains: new Map([["c", { name: "c", basis: "spline", order: 1, rule: "polar", samples: 4, layers: [] }]]),
      chainList: [],
      chainSurfaces: [surface("a"), surface("c")],
      blendSurfaces: [],
      profiles: [],
      joins: [],
      trims: [],
      diagnostics: [],
      overrides: new Map(),
    },
  ];
  const snapshot: IAutoMovieConstructionState.ISnapshot = {
    faces: 2,
    cycles: [[cycle("end")], []],
    inverted: [undefined, false],
    positions: 3,
    coordinates: 3,
    indices: 0,
    owners: 0,
    blends: 0,
    names: new Set(["a", "b"]),
    chainList: 0,
    chainSurfaces: 1,
    blendSurfaces: 0,
    profiles: 0,
    profileEnds: 0,
    fairs: 0,
    joins: 0,
    trims: 0,
  };

  test("truncates the faces and mesh rows to their recorded lengths", () => {
    const [body, state] = grown();
    restoreConstructionState(body, state, snapshot);
    assert.deepEqual(body.faces.map((face) => face.surface.name), ["a", "b"]);
    assert.deepEqual(body.mesh.positions, [0, 0, 0]);
    assert.deepEqual(body.mesh.coordinates, [0, 0, 0]);
    assert.deepEqual(body.mesh.indices, []);
    assert.equal(state.chainSurfaces.length, 1);
  });

  test("puts back each face's cycles and inversion, dropping an absent one", () => {
    const [body, state] = grown();
    restoreConstructionState(body, state, snapshot);
    assert.deepEqual(body.faces[0]!.cycles, [cycle("end")]);
    assert.equal("inverted" in body.faces[0]!, false);
    assert.equal(body.faces[1]!.inverted, false);
  });

  test("forgets the faces and chains of names the snapshot did not hold", () => {
    const [body, state] = grown();
    restoreConstructionState(body, state, snapshot);
    assert.deepEqual([...state.faces.keys()], ["a", "b"]);
    assert.equal(state.chains.has("c"), false);
  });

  test("truncates present optional lists and leaves absent ones absent", () => {
    const [body, state] = grown();
    restoreConstructionState(body, state, snapshot);
    assert.deepEqual(state.profiles, []);
    assert.equal(state.profileEnds, undefined);
    assert.equal(state.fairs, undefined);
  });
});
