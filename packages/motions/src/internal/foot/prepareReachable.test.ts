import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";

import { motionActionContext } from "../test/motions/motionActionContext";
import { motionHumanBody } from "../test/human/motionHumanBody";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareReachable } from "./prepareReachable";
import { readMotionFinding } from "../test/motions/readMotionFinding";

const context = motionActionContext(motionHumanBody("m-average"), {});
const hip = preparePoseBones(context.body)(context.entry.pose)[AutoMovieEngineBoneIndex.leftUpperLeg]!.worldPosition;
const leg: number = AutoMovieEngineVector3.distance(
  context.body.rest[AutoMovieEngineBoneIndex.leftUpperLeg]!,
  context.body.rest[AutoMovieEngineBoneIndex.leftFoot]!,
);
const reachable = prepareReachable(context, "left");

test("admits an ankle within the resting leg's length of the entry hip", () => {
  assert.ok(reachable({ ...hip, y: hip.y - leg }).success);
});

test("refuses an ankle beyond it as reach on the target, with the leg's length as the range", () => {
  const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(reachable({ ...hip, y: hip.y - leg * 1.01 }));
  assert.equal(refusal.axis, "target");
  assert.deepEqual(refusal.feasible, { kind: "range", minimum: 0, maximum: leg, unit: "metres" });
});
