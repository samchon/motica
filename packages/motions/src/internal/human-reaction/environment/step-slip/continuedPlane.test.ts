import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionHumanEntryState, IAutoMovieRigidTransform } from "@automovie/interface";

import { continuedPlane } from "./continuedPlane";
import { requireMotionValue } from "../../../test/motions/requireMotionValue";
import { readMotionFinding } from "../../../test/motions/readMotionFinding";

// A 20° incline about the x axis, its origin on the floor.
const incline: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(20),
};
function sole(part: "leftFoot" | "rightFoot", frame: IAutoMovieRigidTransform | undefined, kind: string = "bear") {
  return { part, kind, support: { kind: "ground", frame } };
}
function entry(overrides: object = {}): IAutoMovieMotionHumanEntryState {
  return {
    time: 2,
    from: { offset: 1, motion: { end: 1 } },
    supports: [sole("leftFoot", incline), sole("rightFoot", incline)],
    ...overrides,
  } as unknown as IAutoMovieMotionHumanEntryState;
}

test("continues the outgoing plane both soles bear on", () => {
  assert.equal(requireMotionValue(continuedPlane(entry(), incline, 1)), incline);
});

test("admits a requested frame elsewhere on the same plane", () => {
  const along: IAutoMovieRigidTransform = {
    position: AutoMovieEngineQuaternion.rotateVector(incline.rotation, { x: 0.4, y: 0, z: 1.5 }),
    rotation: incline.rotation,
  };
  assert.equal(requireMotionValue(continuedPlane(entry(), along, 1)), incline);
});

test("refuses an entry with no predecessor, then one not adjacent to it", () => {
  assert.equal(readMotionFinding(continuedPlane(entry({ from: undefined }), incline, 1)).axis, "slip");
  assert.equal(readMotionFinding(continuedPlane(entry({ time: 2.5 }), incline, 1)).axis, "end");
  assert.equal(readMotionFinding(continuedPlane(entry(), incline, 1.5e-3)).axis, "end");
});

test("refuses soles that do not both bear on a framed ground", () => {
  for (const supports of [
    [sole("leftFoot", incline)],
    [sole("leftFoot", incline), sole("rightFoot", incline, "touch")],
    [sole("leftFoot", incline), sole("rightFoot", undefined)],
  ])
    assert.equal(readMotionFinding(continuedPlane(entry({ supports }), incline, 1)).axis, "slip");
});

test("refuses a tilted or offset plane beyond the film's refinement", () => {
  const tilted: IAutoMovieRigidTransform = {
    position: incline.position,
    rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(30),
  };
  const lifted: IAutoMovieRigidTransform = { position: { x: 0, y: 0.05, z: 0 }, rotation: incline.rotation };
  assert.equal(readMotionFinding(continuedPlane(entry(), tilted, 1)).axis, "ground");
  assert.equal(readMotionFinding(continuedPlane(entry(), lifted, 1)).axis, "ground");
  assert.equal(
    readMotionFinding(continuedPlane(entry({ supports: [sole("leftFoot", incline), sole("rightFoot", tilted)] }), incline, 1)).axis,
    "ground",
  );
});
