import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { describe, test } from "vitest";
import type {
  AutoMovieClinicalAxis,
  IAutoMovieHelperDriver,
  IAutoMovieHelperDriverPose,
  IAutoMovieJointPose,
} from "@automovie/interface";

import { DEFAULT_JOINT_AXES } from "../kinematics/joint-axes/DEFAULT_JOINT_AXES";
import { HELPER_DRIVER_TEST_SKELETON } from "../test/helper-joints/HELPER_DRIVER_TEST_SKELETON";
import { prepareHelperDriverWeights } from "./prepareHelperDriverWeights";

const DRIVER: IAutoMovieHelperDriver = HELPER_DRIVER_TEST_SKELETON.drivers![0]!;

function at(
  flexion: number,
  abduction: number,
  twist: number,
): Pick<IAutoMovieJointPose, AutoMovieClinicalAxis> {
  return { flexion, abduction, twist };
}

describe("prepareHelperDriverWeights", (): void => {
  for (const kernel of ["gaussian", "exponential", "linear"] as const) {
    const weigh = prepareHelperDriverWeights(
      { ...DRIVER, kernel, radius: 120, threshold: 0 },
      DEFAULT_JOINT_AXES,
      undefined,
    )!;

    test(`weighs one on each ${kernel} example and zero on the others`, (): void => {
      DRIVER.poses.forEach((pose: IAutoMovieHelperDriverPose, k: number): void => {
        const weights: number[] = [...weigh(at(pose.flexion, pose.abduction, pose.twist))];
        weights.forEach((weight: number, j: number): void => assert.ok(nclose(weight, j === k ? 1 : 0, 1e-12)));
      });
      assert.ok(nclose(weigh(undefined)[0]!, 1, 1e-12));
    });

    test(`keeps ${kernel} weights in [0, 1] summing to at most one between examples`, (): void => {
      for (let f: number = -30; f <= 120; f += 7.5)
        for (let a: number = -30; a <= 120; a += 7.5) {
          const weights: number[] = [...weigh(at(f, a, 0))];
          for (const weight of weights) assert.ok(weight >= 0 && weight <= 1);
          assert.ok(weights.reduce((s: number, w: number): number => s + w, 0) <= 1 + 1e-12);
        }
    });
  }

  test("reads only the swing or only the twist by the driver's distance", (): void => {
    const swing = prepareHelperDriverWeights(DRIVER, DEFAULT_JOINT_AXES, undefined)!;
    // A twist about the arm leaves its swing, and so its weights, at rest.
    const twisted: number[] = [...swing(at(0, 0, 70))];
    [...swing(undefined)].forEach((weight: number, k: number): void => assert.ok(nclose(twisted[k]!, weight, 1e-12)));
    const twist = prepareHelperDriverWeights(
      {
        ...DRIVER,
        distance: "twist",
        poses: [
          { name: "rest", flexion: 0, abduction: 0, twist: 0, helpers: [] },
          { name: "twist90", flexion: 0, abduction: 0, twist: 90, helpers: [] },
        ],
      },
      DEFAULT_JOINT_AXES,
      undefined,
    )!;
    // A pure swing leaves the twist at rest.
    assert.ok(nclose(twist(at(0, 60, 0))[0]!, 1, 1e-12));
    assert.ok(nclose(twist(at(0, 60, 90))[1]!, 1, 1e-12));
  });

  test("decays the exponential kernel as exp(-d / radius)", (): void => {
    // Two examples on one arc: the solve of [[1, k(b)], [k(b), 1]] against
    // [k(d), k(b - d)] is closed form, so the read weights expose the kernel.
    const radius: number = 95;
    const b: number = 80;
    const weigh = prepareHelperDriverWeights(
      {
        ...DRIVER,
        kernel: "exponential",
        radius,
        normalize: false,
        threshold: 0,
        poses: [
          { name: "rest", flexion: 0, abduction: 0, twist: 0, helpers: [] },
          { name: "far", flexion: b, abduction: 0, twist: 0, helpers: [] },
        ],
      },
      DEFAULT_JOINT_AXES,
      undefined,
    )!;
    const k = (degrees: number): number => Math.exp(-degrees / radius);
    for (const d of [10, 30, 55]) {
      const kb: number = k(b);
      const det: number = 1 - kb * kb;
      const rest: number = (k(d) - kb * k(b - d)) / det;
      const far: number = (k(b - d) - kb * k(d)) / det;
      const weights: number[] = [...weigh(at(d, 0, 0))];
      assert.ok(nclose(weights[0]!, Math.min(1, Math.max(0, rest)), 1e-9));
      assert.ok(nclose(weights[1]!, Math.min(1, Math.max(0, far)), 1e-9));
    }
  });

  test("normalizes the weights when the driver asks", (): void => {
    const weigh = prepareHelperDriverWeights(
      { ...DRIVER, normalize: true, threshold: 0 },
      DEFAULT_JOINT_AXES,
      undefined,
    )!;
    const weights: number[] = [...weigh(at(40, 40, 0))];
    assert.ok(nclose(weights.reduce((s: number, w: number): number => s + w, 0), 1, 1e-12));
  });

  test("refuses examples that are not distinct rotations", (): void => {
    assert.equal(
      prepareHelperDriverWeights(
        {
          ...DRIVER,
          poses: [
            { name: "a", flexion: 0, abduction: 0, twist: 0, helpers: [] },
            { name: "b", flexion: 0, abduction: 0, twist: 45, helpers: [] },
          ],
        },
        DEFAULT_JOINT_AXES,
        undefined,
      ),
      null,
    );
  });
});
