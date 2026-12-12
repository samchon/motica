import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieSkinHelperBone,
  AutoMovieSkinJoint,
  IAutoMovieHelperBone,
  IAutoMovieHelperDriver,
  IAutoMovieSkeleton,
} from "@automovie/interface";

import { HELPER_DRIVER_TEST_SKELETON } from "../test/helper-joints/HELPER_DRIVER_TEST_SKELETON";
import { HELPER_TEST_SKELETON } from "../test/helper-joints/HELPER_TEST_SKELETON";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { validateSkeletonHelpers } from "./validateSkeletonHelpers";

const HELPERS: readonly IAutoMovieHelperBone[] = HELPER_TEST_SKELETON.helpers!;

function paths(helpers: readonly IAutoMovieHelperBone[]): string[] {
  const out = new AutoMovieEngineViolationCollector();
  const skeleton: IAutoMovieSkeleton = { ...HELPER_TEST_SKELETON, helpers: [...helpers] };
  validateSkeletonHelpers(skeleton, "$skeleton", out);
  return out.items.map((item) => item.path);
}

function edit(index: number, change: Partial<IAutoMovieHelperBone>): IAutoMovieHelperBone[] {
  return HELPERS.map((helper, i) => (i === index ? { ...helper, ...change } : helper));
}

describe("validateSkeletonHelpers", (): void => {
  test("admits helpers chained from bones and earlier helpers", (): void => {
    assert.deepEqual(paths(HELPERS), []);
  });

  test("refuses a name that collides with a bone or repeats", (): void => {
    assert.deepEqual(paths(edit(0, { bone: "head" as AutoMovieSkinJoint as AutoMovieSkinHelperBone })), ["$skeleton.helpers[0].bone"]);
    assert.deepEqual(paths(edit(1, { bone: "leftUpperLid" })), ["$skeleton.helpers[1].bone", "$skeleton.helpers[2].parent"]);
  });

  test("refuses a parent declared after the helper or nowhere", (): void => {
    assert.deepEqual(paths([HELPERS[2]!, HELPERS[1]!]), ["$skeleton.helpers[0].parent"]);
    assert.deepEqual(paths(edit(0, { parent: "chest" })), ["$skeleton.helpers[0].parent"]);
  });

  test("refuses an inverted angle range, an inverted or non-finite slide and an unknown follow source", (): void => {
    assert.deepEqual(paths(edit(0, { constraint: { flexion: { min: 50, max: -30 }, abduction: null, twist: null } })), ["$skeleton.helpers[0].constraint.flexion"]);
    assert.deepEqual(paths(edit(1, { slide: { min: { x: 0, y: 0, z: 0.01 }, max: { x: 0, y: 0, z: 0.02 } } })), ["$skeleton.helpers[1].slide.min.z"]);
    assert.deepEqual(paths(edit(1, { slide: { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: Number.NaN } } })), ["$skeleton.helpers[1].slide.max.z"]);
    assert.deepEqual(paths(edit(0, { follow: { source: "rightEye", terms: [] } })), ["$skeleton.helpers[0].follow.source"]);
  });

  test("admits a closure against another helper and refuses one against itself, a closing opposite or a non-positive contact", (): void => {
    assert.deepEqual(paths(edit(0, { closure: { opposite: "tongueTip", axis: "flexion", contact: 40 } })), []);
    assert.deepEqual(paths(edit(0, { closure: { opposite: "leftUpperLid", axis: "flexion", contact: 40 } })), ["$skeleton.helpers[0].closure.opposite"]);
    assert.deepEqual(paths(edit(0, { closure: { opposite: "leftLowerLid", axis: "flexion", contact: 40 } })), ["$skeleton.helpers[0].closure.opposite"]);
    assert.deepEqual(paths(edit(0, { closure: { opposite: "tongueTip", axis: "flexion", contact: 0 } })), ["$skeleton.helpers[0].closure.contact"]);
    const both: IAutoMovieHelperBone[] = edit(0, { closure: { opposite: "tongueTip", axis: "flexion", contact: 40 } }).map((helper) =>
      helper.bone === "tongueTip" ? { ...helper, closure: { opposite: "leftUpperLid", axis: "flexion", contact: 40 } } : helper,
    );
    assert.deepEqual(paths(both), ["$skeleton.helpers[0].closure.opposite", "$skeleton.helpers[2].closure.opposite"]);
  });
});

describe("validateSkeletonHelpers with drivers and twist-swing helpers", (): void => {
  function driverPaths(change: (skeleton: IAutoMovieSkeleton) => IAutoMovieSkeleton): string[] {
    const out = new AutoMovieEngineViolationCollector();
    validateSkeletonHelpers(change(HELPER_DRIVER_TEST_SKELETON), "$skeleton", out);
    return out.items.map((item) => item.path);
  }
  const driver: IAutoMovieHelperDriver = HELPER_DRIVER_TEST_SKELETON.drivers![0]!;
  function withDriver(change: Partial<IAutoMovieHelperDriver>): (skeleton: IAutoMovieSkeleton) => IAutoMovieSkeleton {
    return (skeleton: IAutoMovieSkeleton): IAutoMovieSkeleton => ({ ...skeleton, drivers: [{ ...driver, ...change }] });
  }

  test("admits a driver and twist-swing helpers", (): void => {
    assert.deepEqual(driverPaths((s) => s), []);
  });

  test("refuses a twist-swing source that is no bone and a share outside [-1, 1]", (): void => {
    assert.deepEqual(
      driverPaths((s) => ({
        ...s,
        helpers: s.helpers!.map((h, i) => (i === 0 ? { ...h, twistSwing: { source: "rightUpperArm", twist: -1.5, swing: 0 } } : h)),
      })),
      ["$skeleton.helpers[0].twistSwing.source", "$skeleton.helpers[0].twistSwing.twist"],
    );
  });

  test("refuses a repeated driver, an unknown source, a bad radius or threshold and too few examples", (): void => {
    assert.deepEqual(
      driverPaths((s) => ({ ...s, drivers: [driver, driver] })),
      ["$skeleton.drivers[1].name"],
    );
    assert.deepEqual(driverPaths(withDriver({ source: "rightUpperArm" })), ["$skeleton.drivers[0].source"]);
    assert.deepEqual(driverPaths(withDriver({ radius: 0, threshold: 1 })), ["$skeleton.drivers[0].radius", "$skeleton.drivers[0].threshold"]);
    assert.deepEqual(driverPaths(withDriver({ poses: [driver.poses[0]!] })), ["$skeleton.drivers[0].poses"]);
  });

  test("refuses examples that are not distinct rotations or name unknown helpers and bad scales", (): void => {
    assert.deepEqual(
      driverPaths(withDriver({ poses: [driver.poses[0]!, { ...driver.poses[0]!, name: "twisted", twist: 30 }] })),
      ["$skeleton.drivers[0].poses"],
    );
    assert.deepEqual(
      driverPaths(
        withDriver({
          poses: [
            driver.poses[0]!,
            {
              ...driver.poses[1]!,
              helpers: [
                { bone: "tongueTip", flexion: 10, abduction: null, twist: null },
                { bone: "leftLowerArmTwist", flexion: 10, abduction: null, twist: null, scale: { x: 0, y: 1, z: 1 } },
              ],
            },
          ],
        }),
      ),
      ["$skeleton.drivers[0].poses[1].helpers[0].bone", "$skeleton.drivers[0].poses[1].helpers[1].scale.x"],
    );
  });
});
