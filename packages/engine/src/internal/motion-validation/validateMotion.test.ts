import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieJointPose, IAutoMovieKeyframe } from "@automovie/interface";

import { createSkeleton } from "../test/archetypes/createSkeleton";
import { HELPER_TEST_SKELETON } from "../test/helper-joints/HELPER_TEST_SKELETON";
import { makeMotion } from "../test/engine/makeMotion";
import { validateMotion } from "./validateMotion";

function key(time: number, joints: IAutoMovieJointPose[] = []): IAutoMovieKeyframe {
  return {
    time,
    pose: {
      skeleton: "skeleton-1",
      root: {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      joints,
    },
    expression: null,
    easing: "linear",
    bezier: null,
  };
}

function paths(keys: IAutoMovieKeyframe[], duration: number, skeletonId: string = "skeleton-1"): string[] {
  const result = validateMotion({
    motion: { ...makeMotion(keys, duration), skeleton: skeletonId },
    skeleton: createSkeleton(),
  });
  return result.success ? [] : result.violations.map((v) => `${v.kind} ${v.path}`);
}

describe("validateMotion", (): void => {
  test("two ordered in-range rest keys pass", (): void => {
    assert.deepEqual(paths([key(0), key(1)], 1), []);
  });

  test("a foreign skeleton, empty duration and single key are each reported", (): void => {
    assert.deepEqual(paths([key(0)], 0, "other"), [
      "type $input.skeleton",
      "temporal $input.duration",
      "temporal $input.keyframes",
    ]);
  });

  test("a time outside [0, duration] and a non-increasing time are reported at that key", (): void => {
    assert.deepEqual(paths([key(0), key(2)], 1), ["temporal $input.keyframes[1].time"]);
    assert.deepEqual(paths([key(0.5), key(0.5)], 1), ["temporal $input.keyframes[1].time"]);
  });

  test("each key's easing, rig, range of motion and expression are checked at that key", (): void => {
    const elbow = (flexion: number): IAutoMovieJointPose[] => [
      { bone: "leftLowerArm", flexion, abduction: null, twist: null },
    ];
    assert.deepEqual(paths([{ ...key(0), easing: "cubicBezier", bezier: null }, key(1)], 1), ["type $input.keyframes[0].bezier"]);
    assert.deepEqual(paths([{ ...key(0), pose: { ...key(0).pose, skeleton: "other" } }, key(1)], 1), [
      "type $input.keyframes[0].pose.skeleton",
    ]);
    assert.ok(paths([key(0, elbow(0)), key(1, elbow(175))], 1).some((p) => p.startsWith("rom $input.keyframes[1].pose")));
    assert.ok(
      paths([key(0), { ...key(1), expression: { preset: "happy", intensity: 0.5, blendshapes: [{ channel: "jawOpen", weight: 1.5 }] } }], 1).some(
        (p) => p.startsWith("range $input.keyframes[1].expression"),
      ),
    );
  });

  test("a repeating clip and a joint first keyed by a later key pass", (): void => {
    const result = validateMotion({
      motion: { ...makeMotion([key(0), key(1)], 1), loop: "repeat" },
      skeleton: createSkeleton(),
    });
    assert.equal(result.success, true);
    assert.deepEqual(
      paths([key(0), key(1, [{ bone: "leftLowerArm", flexion: 30, abduction: null, twist: null }])], 1),
      [],
    );
  });

  test("an adjacent-key turn faster than 900 deg/s is a temporal finding on the later pose", (): void => {
    assert.deepEqual(
      paths(
        [
          key(0, [{ bone: "head", flexion: 0, abduction: null, twist: null }]),
          key(0.01, [{ bone: "head", flexion: 10, abduction: null, twist: null }]),
        ],
        1,
      ).filter((p) => p.startsWith("temporal")),
      ["temporal $input.keyframes[1].pose"],
    );
  });

  test("a key articulating a declared helper is refused, since sampling carries humanoid bones only", (): void => {
    const lidded = (time: number): IAutoMovieKeyframe => ({
      ...key(time),
      pose: {
        ...key(time).pose,
        skeleton: HELPER_TEST_SKELETON.id,
        helpers: [{ bone: "leftUpperLid", flexion: 10, abduction: null, twist: null }],
      },
    });
    const result = validateMotion({
      motion: { ...makeMotion([lidded(0), lidded(1)], 1), skeleton: HELPER_TEST_SKELETON.id },
      skeleton: HELPER_TEST_SKELETON,
    });
    assert.deepEqual(result.success ? [] : result.violations.map((v) => `${v.kind} ${v.path}`), [
      "type $input.keyframes[0].pose.helpers",
      "type $input.keyframes[1].pose.helpers",
    ]);
  });
});
