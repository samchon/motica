import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { prepareHumanMountOffSupportsFeet } from "./prepareHumanMountOffSupportsFeet";
import { prepareHumanMountOffSupportsFrame } from "./prepareHumanMountOffSupportsFrame";

function frame(t: number): IAutoMovieRigidTransform {
  return { position: { x: t, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
}

test("reports both absent footrest carriers at the start of a dismount", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext =
    motionActionContext(await humanFixtureBody("m-average"), {}, { offset: 4 });
  const result: ReturnType<typeof prepareHumanMountOffSupportsFeet> =
    prepareHumanMountOffSupportsFeet({
      ...context,
      entry: {
        ...context.entry,
        feet: {
          left: { ...context.entry.feet.left, planted: true },
          right: { ...context.entry.feet.right, planted: true },
        },
        supports: [
          { part: "leftFoot", kind: "plant", socket: "ball",
            support: { kind: "prop", subject: "left", point: "peg", carries: false } },
          { part: "rightFoot", kind: "plant", socket: "ball",
            support: { kind: "prop", subject: "right", point: "peg", carries: false } },
        ],
      },
    }, (): number => 0.5);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): unknown => error.value), ["left", "right"]);
  for (const issue of result.errors) {
    assert.equal(issue.axis, "prop");
    assert.equal(issue.location?.filmTime, 4);
  }
});

test("retains the opening advice and refuses a missing stirrup on its release clock", (): void => {
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "stirrup", value: "left",
    reason: "The stirrup is near its travel limit.",
    fix: "Reduce the travel.",
  }, 4, frame(4).position, "warning");
  const error: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "stirrup", value: "left",
    reason: "The tread has no pose at release.",
    fix: "Keep the stirrup through release.",
  }, 4.5, frame(4.5).position);
  const times: number[] = [];
  function measure(t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    times.push(t);
    return t === 4.5
      ? { success: false, value: null, errors: [error] }
      : { success: true, value: frame(t), warnings: [warning] };
  }
  const result: ReturnType<typeof prepareHumanMountOffSupportsFrame> =
    prepareHumanMountOffSupportsFrame(measure, 4, 0.5, frame(7));
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0], error);
  assert.equal(result.warnings?.[0], warning);
  assert.deepEqual(times, [4, 4.5]);
});

test("holds the release frame without consulting the carrier after release", (): void => {
  const times: number[] = [];
  function read(t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    times.push(t);
    return { success: true, value: frame(t) };
  }
  const result: ReturnType<typeof prepareHumanMountOffSupportsFrame> =
    prepareHumanMountOffSupportsFrame(read, 4, 0.5, frame(7));
  assert.ok(result.success);
  assert.deepEqual(requireMotionValue(result.value.at(0.25)), frame(7.25));
  const count: number = times.length;
  assert.deepEqual(requireMotionValue(result.value.at(0.5)), frame(7.5));
  assert.deepEqual(requireMotionValue(result.value.at(2)), frame(7.5));
  assert.equal(times.length, count);
  assert.ok(times.every((time: number): boolean => time >= 4 && time <= 4.5));
});

test("keeps a moving support's partial frame and findings on the held interval", (): void => {
  const finding: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "stirrup", value: "left",
    reason: "The tread stopped before its requested travel.",
    fix: "Shorten the requested travel.",
  }, 4.25, frame(4.125).position);
  function read(t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null> {
    if (t === 4.25) return { success: false, value: frame(4.125), errors: [finding] };
    if (t === 4.375) return { success: false, value: null, errors: [finding] };
    return { success: true, value: frame(t) };
  }
  const prepared: ReturnType<typeof prepareHumanMountOffSupportsFrame> =
    prepareHumanMountOffSupportsFrame(read, 4, 0.5, frame(7));
  assert.ok(prepared.success);
  const partial: ReturnType<typeof prepared.value.at> = prepared.value.at(0.25);
  assert.ok(!partial.success);
  assert.equal(partial.errors[0], finding);
  assert.deepEqual(partial.value, frame(7.125));
  const missing: ReturnType<typeof prepared.value.at> = prepared.value.at(0.375);
  assert.ok(!missing.success);
  assert.equal(missing.errors[0], finding);
  assert.equal(missing.value, null);
  assert.deepEqual(requireMotionValue(prepared.value.at(0.125)), frame(7.125));
});
