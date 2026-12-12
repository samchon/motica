import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidAtlas, IAutoMovieSolidSurface } from "@automovie/interface";


import type { AutoMovieEngineSolidTraceSolve } from "../../geometry/AutoMovieEngineSolidTraceSolve";
import { solidTraceTrial } from "./solidTraceTrial";

describe("solidTraceTrial", () => {
  // Plane (u, v, height) over stations 0..1.
  const plane = (height: number): IAutoMovieSolidSurface => ({
    name: `plane${height}`,
    orientation: 1,
    domain: [0, 1],
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [u, v, height],
        u: [1, 0, 0],
        v: [0, 1, 0],
        uu: [0, 0, 0],
        uv: [0, 0, 0],
        vv: [0, 0, 0],
      },
    }),
  });
  // Face 0 continues past station 1 into face 1 at station u - 1; face 1 is open past it.
  const atlas: IAutoMovieSolidAtlas = {
    faces: [plane(0), plane(5)],
    name: "planes",
    kept: () => ({ success: true, value: true }),
    across: (face: number, u: number, v: number) => ({
      success: true,
      value: face === 0 && u > 1 ? { face: 1, u: u - 1, v } : null,
    }),
  };

  test("reads the face's own jet inside its domain", () => {
    const trial = solidTraceTrial(atlas, 0, 0.5, 2, false);
    assert.deepEqual(trial && { face: trial.face, u: trial.u, v: trial.v, crossed: trial.crossed, p: trial.jet.p }, {
      face: 0,
      u: 0.5,
      v: 2,
      crossed: false,
      p: [0.5, 2, 0],
    });
  });

  test("crosses into the neighbouring face past the domain", () => {
    const trial = solidTraceTrial(atlas, 0, 1.25, 2, true);
    assert.deepEqual(trial && { face: trial.face, u: trial.u, v: trial.v, crossed: trial.crossed, p: trial.jet.p }, {
      face: 1,
      u: 0.25,
      v: 2,
      crossed: true,
      p: [0.25, 2, 5],
    });
  });

  test("retains each refusal and clears a stale one", () => {
    const observation = { trial: { reason: "host-open-boundary", chart: [0, 0], face: 9 } } as unknown as AutoMovieEngineSolidTraceSolve.IObservation;
    assert.equal(solidTraceTrial(atlas, 0, 0.5, 2, false, observation) !== null, true);
    assert.equal(observation.trial, null);
    assert.equal(solidTraceTrial(atlas, 4, 0.5, 2, true, observation), null);
    assert.deepEqual(observation.trial, { reason: "invalid-host-chart", chart: [0.5, 2], face: 4 });
    assert.equal(solidTraceTrial(atlas, 0, 1.25, 2, false, observation), null);
    assert.deepEqual(observation.trial, { reason: "host-crossing-budget", chart: [1.25, 2], face: 0 });
    assert.equal(solidTraceTrial(atlas, 1, 1.25, 2, true, observation), null);
    assert.deepEqual(observation.trial, { reason: "host-open-boundary", chart: [1.25, 2], face: 1 });
  });
});
