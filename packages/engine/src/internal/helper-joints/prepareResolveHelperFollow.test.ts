import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { describe, test } from "vitest";
import type { IAutoMovieHelperPose, IAutoMoviePose } from "@automovie/interface";

import { prepareResolveExpressionJoints } from "../expression-joints/prepareResolveExpressionJoints";
import { HELPER_DRIVER_TEST_SKELETON } from "../test/helper-joints/HELPER_DRIVER_TEST_SKELETON";
import { HELPER_TEST_SKELETON } from "../test/helper-joints/HELPER_TEST_SKELETON";
import { prepareResolveHelperFollow } from "./prepareResolveHelperFollow";

function pose(eye: number | null, lid?: number): IAutoMoviePose {
  return {
    skeleton: HELPER_TEST_SKELETON.id,
    root: null,
    joints:
      eye === null ? [] : [{ bone: "leftEye", flexion: eye, abduction: null, twist: null }],
    ...(lid === undefined
      ? {}
      : { helpers: [{ bone: "leftUpperLid", flexion: lid, abduction: null, twist: null }] }),
  };
}

function lid(followed: IAutoMoviePose): number {
  const found: IAutoMovieHelperPose | undefined = followed.helpers?.find(
    (h: IAutoMovieHelperPose): boolean => h.bone === "leftUpperLid",
  );
  return found?.flexion ?? 0;
}

describe("prepareResolveHelperFollow", (): void => {
  const follow = prepareResolveHelperFollow(HELPER_TEST_SKELETON);

  test("adds the share of the source angle its sign selects", (): void => {
    assert.ok(nclose(lid(follow(pose(20))), 10, 1e-12));
    assert.ok(nclose(lid(follow(pose(-20))), -5, 1e-12));
  });

  test("adds to the helper's own angle and clamps the sum to its constraint", (): void => {
    assert.ok(nclose(lid(follow(pose(20, 30))), 40, 1e-12));
    // 30 + 60 * 0.5 = 60 holds at 50.
    assert.ok(nclose(lid(follow(pose(60, 30))), 50, 1e-12));
  });

  test("follows a source angle a channel gave as it follows a posed one", (): void => {
    const express = prepareResolveExpressionJoints(HELPER_TEST_SKELETON, [
      { channel: "eyeLookDownLeft", joint: "leftEye", flexion: 40, abduction: 0, twist: 0 },
    ]);
    const channeled: IAutoMoviePose = express({
      pose: pose(null),
      expression: {
        preset: "neutral",
        intensity: 0,
        blendshapes: [{ channel: "eyeLookDownLeft", weight: 0.5 }],
      },
    }).pose;
    assert.ok(nclose(lid(follow(channeled)), lid(follow(pose(20))), 1e-12));
    assert.ok(nclose(lid(follow(channeled)), 10, 1e-12));
  });

  test("returns the pose itself when no source angle moves a follower", (): void => {
    const still: IAutoMoviePose = pose(null, 30);
    assert.equal(follow(still), still);
    const level: IAutoMoviePose = pose(0);
    assert.equal(follow(level), level);
  });
});

describe("prepareResolveHelperFollow with pose-space drivers", (): void => {
  const follow = prepareResolveHelperFollow(HELPER_DRIVER_TEST_SKELETON);

  function arm(flexion: number, abduction: number, twist: number = 0, own?: IAutoMovieHelperPose): IAutoMoviePose {
    return {
      skeleton: HELPER_DRIVER_TEST_SKELETON.id,
      root: null,
      joints: [{ bone: "leftUpperArm", flexion, abduction, twist }],
      ...(own === undefined ? {} : { helpers: [own] }),
    };
  }

  function corrective(driven: IAutoMoviePose): IAutoMovieHelperPose | undefined {
    return driven.helpers?.find((h: IAutoMovieHelperPose): boolean => h.bone === "leftLowerArmTwist");
  }

  test("reproduces each example's helper articulation at its source rotation", (): void => {
    const abducted: IAutoMovieHelperPose = corrective(follow(arm(0, 90)))!;
    assert.ok(nclose(abducted.flexion!, 20, 1e-9));
    assert.ok(nclose(abducted.translation!.x, 0.01, 1e-9));
    assert.ok(nclose(abducted.scale!.x, 1.2, 1e-9));
    assert.ok(nclose(abducted.scale!.y, 1, 1e-9));
    assert.ok(nclose(corrective(follow(arm(90, 0)))!.flexion!, -10, 1e-9));
    const rest: IAutoMoviePose = arm(0, 0);
    assert.equal(follow(rest), rest);
  });

  test("interpolates smoothly and stays within the examples between them", (): void => {
    let previous: number = 0;
    for (let a: number = 0; a <= 90; a += 1) {
      const flexion: number = corrective(follow(arm(0, a)))?.flexion ?? 0;
      assert.ok(flexion >= -10 - 1e-9 && flexion <= 20 + 1e-9, `${a}: ${flexion}`);
      assert.ok(Math.abs(flexion - previous) <= 1, `${a}: ${previous} to ${flexion}`);
      previous = flexion;
    }
  });

  test("depends on the frame's pose alone", (): void => {
    const first: IAutoMoviePose = follow(arm(30, 50));
    follow(arm(80, 10));
    assert.deepEqual(follow(arm(30, 50)), first);
  });

  test("adds to the helper's own pose and clamps the sum once", (): void => {
    const own: IAutoMovieHelperPose = { bone: "leftLowerArmTwist", flexion: 25, abduction: null, twist: null, translation: { x: 0.015, y: 0, z: 0 } };
    const driven: IAutoMovieHelperPose = corrective(follow(arm(0, 90, 0, own)))!;
    assert.ok(nclose(driven.flexion!, 40, 1e-12));
    assert.ok(nclose(driven.translation!.x, 0.02, 1e-12));
  });

  test("refuses a driver whose examples are not distinct rotations", (): void => {
    assert.throws(
      () =>
        prepareResolveHelperFollow({
          ...HELPER_DRIVER_TEST_SKELETON,
          drivers: [
            {
              ...HELPER_DRIVER_TEST_SKELETON.drivers![0]!,
              poses: [
                { name: "a", flexion: 0, abduction: 0, twist: 0, helpers: [] },
                { name: "b", flexion: 0, abduction: 0, twist: 30, helpers: [] },
              ],
            },
          ],
        }),
      /singular kernel matrix/,
    );
  });
});
