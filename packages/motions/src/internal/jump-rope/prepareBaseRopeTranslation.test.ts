import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanProp, IAutoMovieRigidTransform } from "@automovie/interface";

import { prepareBaseRopeTranslation } from "./prepareBaseRopeTranslation";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const FRAME: IAutoMovieRigidTransform = {
  position: { x: 1, y: 2, z: -3 },
  rotation: { x: 0, y: 0, z: 0, w: 2 },
};

test("translates the anchor by its floor velocity and declares that velocity", () => {
  const velocity = { x: 0.09, y: 0, z: -0.04 };
  const motion: IAutoMovieMotionHumanProp.IMotion =
    requireMotionValue(prepareBaseRopeTranslation({ frame: FRAME, velocity }));
  // Film seconds 0, 2.5 and -1 read origin + velocity * t: the material
  // station is affine in film time on both sides of zero.
  for (const t of [0, 2.5, -1])
    assert.deepEqual(motion(t), {
      position: {
        x: FRAME.position.x + velocity.x * t,
        y: FRAME.position.y,
        z: FRAME.position.z + velocity.z * t,
      },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    });
  // The declared velocity is the given one, a frozen copy the caller cannot
  // change after preparation.
  assert.deepEqual(motion.velocity, velocity);
  assert.notEqual(motion.velocity, velocity);
  velocity.x = 1;
  assert.equal(motion.velocity!.x, 0.09);
  assert.equal(motion(1).position.x, 1.09);
  assert.ok(Object.isFrozen(motion) && Object.isFrozen(motion.velocity));
});

test("leaves an opaque wrapper of the motion without a declared velocity", () => {
  const motion: IAutoMovieMotionHumanProp.IMotion = requireMotionValue(prepareBaseRopeTranslation({
    frame: FRAME,
    velocity: { x: 0.09, y: 0, z: -0.04 },
  }));
  const wrapped = (t: number): IAutoMovieRigidTransform => motion(t);
  assert.equal("velocity" in wrapped, false);
});

test("refuses a climbing velocity and an anchor without an attitude", () => {
  for (const [props, axis] of [
    [{ frame: FRAME, velocity: { x: 0.09, y: 0.1, z: -0.04 } }, "velocity"],
    [
      {
        frame: { ...FRAME, rotation: { x: 0, y: 0, z: 0, w: 0 } },
        velocity: { x: 0.09, y: 0, z: -0.04 },
      },
      "frame",
    ],
  ] as const)
    assert.equal(readMotionFinding(prepareBaseRopeTranslation(props)).axis, axis);
  // The adjacent admitted values: a level velocity and any nonzero attitude.
  assert.ok(
    prepareBaseRopeTranslation({
      frame: { ...FRAME, rotation: { x: 0, y: 1e-300, z: 0, w: 0 } },
      velocity: { x: 0, y: 0, z: 0 },
    }).success,
  );
});
