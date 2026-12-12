import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoleVaultLinks } from "./preparePoleVaultLinks";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";

test("reads each upper hinge once and falls back to the posed material order", () => {
  const reads: string[] = [];
  let fullPoses: number = 0;
  const offset: IAutoMovieAffordance = {
    ...hinge("decoy", 1.5, 0),
    kind: "handle",
  };
  const articulate: IAutoMovieMotionHumanProp.IArticulate = (
    state,
  ): IAutoMovieMotionHumanProp.IPosed => {
    ++fullPoses;
    return {
      affordances: [
        hinge("upper", 3, state.upper ?? 0),
        offset,
        hinge("lower", 1, 9),
      ],
    };
  };
  const read: ReturnType<typeof preparePoleVaultLinks> = preparePoleVaultLinks(
    {
      subject: "pole",
      affordances: [hinge("upper", 3, 0), offset, hinge("lower", 1, 0)],
      articulate,
      articulateSite: (id, state): IAutoMovieAffordance | undefined => {
        reads.push(id);
        return id === "lower" ? hinge(id, 1, state.lower ?? 0) : undefined;
      },
    },
    [point(0, 1), point(0.4, 0.5), point(0, 0.75), point(0.2, 3)],
  );
  assert.equal(fullPoses, 0);
  assert.deepEqual(
    requireMotionValue(read({ upper: 5, lower: 2 }, 2)).map((frame: IAutoMovieRigidTransform): IAutoMovieVector3 => frame.position),
    [point(5, 1), point(2.4, 0.5), point(2, 0.75), point(0.2, 3)],
  );
  assert.deepEqual(reads, ["upper", "lower"]);
  assert.equal(fullPoses, 1);
  assert.deepEqual(
    requireMotionValue(read({ upper: -1, lower: 1 }, 2)).map((frame: IAutoMovieRigidTransform): IAutoMovieVector3 => frame.position),
    [point(-1, 1), point(1.4, 0.5), point(1, 0.75), point(0.2, 3)],
  );
  assert.deepEqual(reads, ["upper", "lower", "upper", "lower"]);
  assert.equal(fullPoses, 2);
});

test("refuses an attached grip whose material frame cannot be posed", () => {
  const read: ReturnType<typeof preparePoleVaultLinks> = preparePoleVaultLinks(
    { subject: "pole", affordances: [hinge("link", 1, 0)] },
    [point(0, 0.5)],
  );
  const result: ReturnType<typeof read> = read({}, 1.25);
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  assert.equal(result.value, null);
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, "pole");
  assert.equal(error.value, "link");
  assert.equal(error.location?.filmTime, 1.25);
});

/** Place a hinged segment's upper end on the shaft. */
function hinge(id: string, y: number, x: number): IAutoMovieAffordance {
  return {
    id,
    kind: "hinge",
    extent: null,
    frame: {
      translation: point(x, y),
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
  };
}

/** Express a point in the pole's plane in metres. */
function point(x: number, y: number): IAutoMovieVector3 {
  return { x, y, z: 0 };
}
