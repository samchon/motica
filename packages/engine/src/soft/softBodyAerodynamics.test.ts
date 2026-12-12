import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieSoftAerodynamics,
  IAutoMovieSoftBodyDomain,
  IAutoMovieSoftBodyState,
} from "@automovie/interface";

import { softPanel } from "../internal/test/engine/softPanel";
import { AutoMovieEngineSoftBody } from "./AutoMovieEngineSoftBody";

// A weightless, unconstrained 1 m square of two triangles at y = 2.
const DOMAIN: IAutoMovieSoftBodyDomain = softPanel({
  columns: 2,
  rows: 2,
  origin: { x: 0, y: 2, z: 0 },
  spacing: { u: 1, v: 1 },
});
DOMAIN.solver.gravity = { x: 0, y: 0, z: 0 };
DOMAIN.solver.stiffness = { structural: 0, shear: 0, bend: 0 };
DOMAIN.mass = [1, 1, 1, 1];
const DT: number = DOMAIN.solver.fixedStepDuration;
const RHO: number = 1.225;
const STILL: readonly number[] = [0, 0, 0, 0];
// At 2 m/s the dynamic pressure on one half-square-metre triangle is RHO
// newtons, shared by its three corners; corners 1 and 2 touch both faces.
const MOVEMENT: readonly number[] = [1, 2, 2, 1].map((faces: number): number => (faces * RHO * DT * DT) / 3);
const FRONT: IAutoMovieSoftAerodynamics = {
  wind: { mean: { x: 0, y: 0, z: -2 } },
  drag: 1,
  lift: 0,
  twoSided: false,
};

/** Admit the sheet with its air and prepare its simulation. */
function prepare(
  aerodynamics: IAutoMovieSoftAerodynamics,
  mass: number[] = DOMAIN.mass,
): (step: number) => IAutoMovieSoftBodyState {
  const input: IAutoMovieSoftBodyDomain = { ...DOMAIN, mass, aerodynamics };
  assert.ok(AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain: input }).success);
  return AutoMovieEngineSoftBody.prepareSimulateSoftBody(input);
}

/** Assert each particle moved from rest by its x and z displacement only. */
function displaced(state: IAutoMovieSoftBodyState, x: readonly number[], z: readonly number[]): void {
  state.positions.forEach((coordinate: number, i: number): void => {
    const particle: number = Math.floor(i / 3);
    const axis: number = i % 3;
    const delta: number = axis === 0 ? x[particle]! : axis === 2 ? z[particle]! : 0;
    assert.ok(nclose(coordinate, DOMAIN.rest[i]! + delta, 1e-12), `coordinate ${i}`);
  });
}

describe("AutoMovieEngineSoftBody aerodynamics", (): void => {
  test("shares front drag by incidence, leaves a one-sided back still and pushes a two-sided back", (): void => {
    displaced(prepare(FRONT)(1), STILL, MOVEMENT.map((d: number): number => -d));
    const back: IAutoMovieSoftAerodynamics = { ...FRONT, wind: { mean: { x: 0, y: 0, z: 2 } } };
    displaced(prepare(back)(1), STILL, STILL);
    displaced(prepare({ ...back, twoSided: true })(1), STILL, MOVEMENT);
  });

  test("lifts perpendicular to a 45 degree flow", (): void => {
    // Flow (2, 0, -2) at lift one: (-RHO/sqrt 2, 0, -RHO/sqrt 2) per face.
    const lifted: number[] = MOVEMENT.map((d: number): number => -d / Math.SQRT2);
    displaced(
      prepare({ ...FRONT, drag: 0, lift: 1, wind: { mean: { x: 2, y: 0, z: -2 } } })(1),
      lifted,
      lifted,
    );
  });

  test("loads each face with the sheared air speed at its centroid", (): void => {
    // Linear shear over 2 m: centroids at 5/3 and 4/3 m see those speeds.
    const top: number = (-RHO * (5 / 3) ** 2 * DT * DT) / 12;
    const bottom: number = (-RHO * (4 / 3) ** 2 * DT * DT) / 12;
    displaced(
      prepare({ ...FRONT, wind: { ...FRONT.wind, shear: { height: 2, exponent: 1 } } })(1),
      STILL,
      [top, top + bottom, top + bottom, bottom],
    );
  });

  test("drives a translating sheet by its start-of-step air speed and replays on a reverse seek", (): void => {
    // Mass proportional to incidence moves every corner alike.
    const translate = prepare(FRONT, [1, 2, 2, 1]);
    const first: number = (RHO * DT) / 3;
    const second: number = first + (RHO * (2 - first) ** 2 * DT) / 12;
    displaced(translate(2), STILL, STILL.map((): number => -(first + second) * DT));
    displaced(translate(1), STILL, STILL.map((): number => -first * DT));
  });

  test("reports a negative coefficient and an inadmissible shear at their paths", (): void => {
    const malformed = AutoMovieEngineSoftBody.validateSoftBodyDomain({
      domain: {
        ...DOMAIN,
        aerodynamics: { ...FRONT, drag: -1, wind: { ...FRONT.wind, shear: { height: 0, exponent: 1 } } },
      },
    });
    assert.ok(!malformed.success);
    const paths: string[] = malformed.errors.map(({ path }): string => path);
    assert.ok(paths.includes("$input.aerodynamics.drag"));
    assert.ok(paths.includes("$input.aerodynamics.wind.shear.height"));
  });
});
