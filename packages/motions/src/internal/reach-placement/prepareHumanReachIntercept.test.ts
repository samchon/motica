import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropLaunch,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparedMotion } from "../test/motions/preparedMotion";
import { prepareHumanReachIntercept } from "./prepareHumanReachIntercept";

test("a declined approach keeps its findings without sampling the unchecked prop frame", async (): Promise<void> => {
  const launch: IAutoMovieMotionPropLaunch = {
    prop: "ball", time: 0, point: { x: 0, y: 1, z: 2 },
    velocity: { x: 0, y: 1, z: -2 },
    sphere: { radius: 0.06, centre: ORIGIN.position },
  };
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, {
      actions: {
        pass: {
          subject: "partner", name: "throwObject", family: "throwObject", params: {},
          motion: { ...preparedMotion.of([]), launches: [launch] },
          offset: 0, entryTime: 0, end: 1,
        },
      },
    },
  );
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach", axis: "flight", value: 0.75,
    reason: "the ball grazes the rim", fix: "raise the pass",
  }, 0.75, undefined, "warning");
  const failure: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach", axis: "flight", value: 0.8,
    reason: "the ball struck the rim", fix: "raise the pass",
  }, 0.8);
  const unchecked: number[] = [];
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "ball", frame: ORIGIN, points: {} },
    launchAt: (): IAutoMovieMotionPropLaunch => launch,
    frame(t: number): IAutoMovieRigidTransform {
      unchecked.push(t);
      return ORIGIN;
    },
    flightApproach(): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>> {
      return { success: false, value: null, errors: [failure], warnings: [warning] };
    },
  };
  const solve: IAutoMovieMotionHumanIntercept.ISolve = {
    prop: "ball", anchor: "pass", start: 0.75, end: 0.8, time: 0.8,
  };
  const result: ReturnType<typeof prepareHumanReachIntercept> = prepareHumanReachIntercept(
    { ...context, prop: (): IAutoMovieMotionHumanPropReader => reader }, solve,
  );
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors, [failure]);
  assert.deepEqual(result.warnings, [warning]);
  assert.deepEqual(unchecked, []);
});
