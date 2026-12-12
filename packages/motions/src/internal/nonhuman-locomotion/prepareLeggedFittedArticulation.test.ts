import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ILeggedFittedArticulationProps } from "./leggedFittedArticulation-operations/ILeggedFittedArticulationProps";
import { prepareLeggedFittedArticulation } from "./prepareLeggedFittedArticulation";

const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
const REACH: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

const ABOUT_UP: (degrees: number) => IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(UP);

/** A one-link limb turning about +Y by `angle(t)` degrees, its sole 1 m out. */
function limb(
  angle: (t: number) => number,
  times: readonly number[],
  offset: number = 0,
): { props: ILeggedFittedArticulationProps; fits: number[] } {
  const fits: number[] = [];
  const turn = (t: number): IAutoMovieQuaternion => ABOUT_UP(angle(t));
  return {
    fits,
    props: {
      times,
      rates: new Map(),
      fit: (t: number): readonly IAutoMovieQuaternion[] => {
        fits.push(t);
        return [turn(t)];
      },
      goal: (t: number) => ({
        target: {
          ...AutoMovieEngineQuaternion.rotateVector(turn(t), REACH),
          y: offset,
        },
        rotation: turn(t),
      }),
      sample: (_t: number, rotations: readonly IAutoMovieQuaternion[]): IAutoMovieRigidTransform => ({
        position: AutoMovieEngineQuaternion.rotateVector(rotations[0]!, REACH),
        rotation: rotations[0]!,
      }),
    },
  };
}

describe("prepareLeggedFittedArticulation", () => {
  test("keeps the required keys when the joint track already holds the sole's path", () => {
    // A steady turn: the track between its two keys is the path itself.
    const { props, fits } = limb((t: number): number => 90 * t, [0, 1]);
    const fitted = prepareLeggedFittedArticulation(props);
    assert.ok(fitted.success);
    assert.deepEqual(fits, [0, 1]);
    for (const t of [0, 0.3, 0.5, 1]) {
      const sole: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        fitted.value(t)[0]!,
        REACH,
      );
      const expected: IAutoMovieVector3 = { x: Math.cos((t * Math.PI) / 2), y: 0, z: -Math.sin((t * Math.PI) / 2) };
      assert.ok(Math.hypot(sole.x - expected.x, sole.y - expected.y, sole.z - expected.z) <= 1e-9, `${t}`);
    }
  });

  test("refines an accelerating turn and fits each key time once across rounds", () => {
    const { props, fits } = limb((t: number): number => 170 * t * t * t, [0, 1]);
    const fitted = prepareLeggedFittedArticulation(props);
    assert.ok(fitted.success);
    // The refinement added keys, and every key was solved exactly once.
    assert.ok(fits.length > 2);
    assert.equal(new Set(fits).size, fits.length);
  });

  test("refuses a sole goal the fitted joints miss beyond the rigid bound", () => {
    const { props } = limb((t: number): number => 60 * t, [0, 1], 0.5);
    const fitted = prepareLeggedFittedArticulation(props);
    assert.ok(!fitted.success);
    assert.equal(fitted.value, null);
    assert.match(fitted.errors[0]!.reason, /misses its goal by 0\.5 m at 0 s/);
    assert.equal(fitted.errors[0]!.location?.filmTime, 0);
    assert.equal(fitted.errors[0]!.value, 0.5);
  });
});
