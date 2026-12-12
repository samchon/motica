import type { IAutoMovieMotionHumanProp } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { prepareDecide } from "./prepareDecide";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("prepareDecide", () => {
  test("sticks a body that declares an embedding depth, before any rebound", () => {
    // The same body would refuse a rebound (friction and a radius, no
    // restitution), so the stick shows the depth is read first.
    assert.deepEqual(
      requireMotionValue(prepareDecide(
        {
          ...BARE,
          body: {
            mass: 0.02,
            centerOfMass: null,
            friction: 0.4,
            contact: { embed: 0.05 },
          },
        },
        0.1,
      )({ kind: "ground" })),
      { kind: "stick", depth: 0.05 },
    );
  });

  test("leaves a prop without a body where it struck", () => {
    assert.equal(requireMotionValue(prepareDecide(BARE, 0.1)({ kind: "ground" })), undefined);
  });

  test("takes the body's measured radius when none is given", () => {
    // A box of least half extent 0.05 bounces with a roll at that radius.
    assert.deepEqual(
      requireMotionValue(prepareDecide({
        ...BARE,
        body: {
          mass: 1,
          centerOfMass: null,
          friction: 0.4,
          restitution: 0.5,
          contact: { rolling: 0.02 },
        },
        shapes: [
          {
            id: "crate",
            kind: "box",
            halfExtents: { x: 0.2, y: 0.05, z: 0.1 },
            material: "wood",
            transform: BARE.frame,
          },
        ],
      })({ kind: "ground" })),
      {
        kind: "bounce",
        restitution: 0.5,
        friction: 0.4,
        roll: { radius: 0.05, resistance: 0.02 },
      },
    );
  });
});

const BARE: IAutoMovieMotionHumanProp = {
  subject: "rock",
  frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  points: {},
};
