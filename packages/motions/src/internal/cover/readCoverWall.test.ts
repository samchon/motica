import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { ICoverWallContext } from "./ICoverWallContext";
import { readCoverWall } from "./readCoverWall";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { ICoverFace } from "./ICoverFace";

test("reads the wall axes and width in its displayed world frame", () => {
  const readSeconds: number[] = [];
  const face: ICoverFace = requireMotionValue(readCoverWall(wallContext(4, false, readSeconds), "wall", "face"));

  assert.deepEqual(readSeconds, [2.75]);
  assert.deepEqual(face.center, { x: 3, y: 0, z: -2 });
  assert.equal(face.half, 2);
  // A quarter turn around +Y sends the local +Z normal to +X and +X to -Z.
  near(face.normal.x, 1);
  near(face.normal.y, 0);
  near(face.normal.z, 0);
  near(face.axis.x, 0);
  near(face.axis.y, 0);
  near(face.axis.z, -1);
});

test("refuses unavailable wall geometry before reading the displayed frame", () => {
  const readSeconds: number[] = [];
  const requests = [
    { width: 4, moving: false, face: "missing" },
    { width: 0, moving: false, face: "face" },
    { width: 4, moving: true, face: "face" },
  ];
  for (const { width, moving, face } of requests) {
    const wall: ReturnType<typeof readCoverWall> = readCoverWall(wallContext(width, moving, readSeconds), "wall", face);
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(wall);
    assert.equal(wall.value, null);
    assert.deepEqual([error.kind, error.axis, error.value], ["affordance", "face", face]);
  }
  assert.deepEqual(readSeconds, []);
});

function wallContext(
  width: number,
  moving: boolean,
  readSeconds: number[],
): ICoverWallContext {
  const frame: IAutoMovieRigidTransform = {
    position: { x: 3, y: 7, z: -2 },
    rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
  };
  const affordance: IAutoMovieAffordance = {
    id: "face",
    kind: "surface",
    extent: null,
    width,
    frame: {
      translation: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
  };
  const prop: IAutoMovieMotionHumanProp = {
    subject: "wall",
    frame,
    points: {},
    affordances: [affordance],
    ...(moving ? { motion: (): IAutoMovieRigidTransform => frame } : {}),
  };
  return {
    offset: 2.75,
    prop: (subject: string) => {
      assert.equal(subject, "wall");
      return {
        prop,
        frame(t: number): IAutoMovieRigidTransform {
          readSeconds.push(t);
          return frame;
        },
      };
    },
  };
}

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} differs from ${expected}`);
}
