import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareResolvedContactFreedomMirror } from "./prepareResolvedContactFreedomMirror";
import { prepareResolvedContactFreedomPoint } from "./prepareResolvedContactFreedomPoint";
import { prepareResolvedContactFreedomRotation } from "./prepareResolvedContactFreedomRotation";
import { readResolvedContactFreedomResidualAxes } from "./readResolvedContactFreedomResidualAxes";
import { readResolvedContactFreedomTurnAxis } from "./readResolvedContactFreedomTurnAxis";
import { requireResolvedContactFreedom } from "./requireResolvedContactFreedom";
import { readMotionFinding } from "../test/motions/readMotionFinding";

const world: IAutoMovieMotionFrameTarget = {
  type: "world",
  transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
};
const unresolved: [IAutoMovieMotionContactFreedom, string][] = [
  [{ type: "path", along: world, length: 1 }, "freedom.along"],
  [{ type: "slab", normal: { x: 0, y: 1, z: 0 }, of: world }, "freedom.of"],
];

/** Require the actual input frame and its refusal axis. */
function refuses(result: IAutoMovieResult<unknown, IAutoMovieMotionError>, axis: string): void {
  const error: IAutoMovieMotionError = readMotionFinding(result);
  assert.equal(result.value, null);
  assert.equal(error.kind, "parameter");
  assert.equal(error.axis, axis);
  assert.equal(error.value, world);
}

test("admits a freedom whose directions are in the limb and refuses a world-framed one on its frame", () => {
  for (const freedom of [
    undefined,
    { type: "fixed" },
    { type: "slab", normal: { x: 0, y: 1, z: 0 } },
    { type: "cone", axis: { x: 0, y: 0, z: 1 }, from: 20, to: 60 },
  ] as const)
    assert.ok(requireResolvedContactFreedom(freedom).success);
  for (const [freedom, axis] of unresolved)
    refuses(requireResolvedContactFreedom(freedom), axis);
});

test("refuses an unresolved freedom in every resolved reader before binding it", () => {
  type Result = IAutoMovieResult<unknown, IAutoMovieMotionError>;
  const readers: ((freedom: IAutoMovieMotionContactFreedom) => Result)[] = [
    (freedom: IAutoMovieMotionContactFreedom): Result => prepareResolvedContactFreedomMirror((v: IAutoMovieVector3): IAutoMovieVector3 => v)(freedom),
    (freedom: IAutoMovieMotionContactFreedom): Result => prepareResolvedContactFreedomPoint({ x: 0, y: 0, z: 0 }, undefined, freedom),
    (freedom: IAutoMovieMotionContactFreedom): Result => prepareResolvedContactFreedomRotation(freedom),
    (freedom: IAutoMovieMotionContactFreedom): Result => readResolvedContactFreedomResidualAxes(freedom),
    (freedom: IAutoMovieMotionContactFreedom): Result => readResolvedContactFreedomTurnAxis(freedom),
  ];
  for (const read of readers)
    for (const [freedom, axis] of unresolved)
      refuses(read(freedom), axis);
});
