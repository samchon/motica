import assert from "node:assert/strict";
import { test, describe } from "vitest";
import type { IHumanAimTrackKeys } from "./IHumanAimTrackKeys";
import { prepareHumanAimTrack } from "./prepareHumanAimTrack";

import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanPreparedAim,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedRoot,
} from "@automovie/interface";
import { AutoMovieMotionHumanEvaluator } from "../../index";
import { prepareHumanJointTrack } from "./prepareHumanJointTrack";
import { prepareHumanRootTrack } from "./prepareHumanRootTrack";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { nclose } from "@automovie/config";
import { preparedMotion } from "../test/motions/preparedMotion";
function checkedAim(keys: IHumanAimTrackKeys): IAutoMovieMotionHumanPreparedAim {
  const result: ReturnType<typeof prepareHumanAimTrack> = prepareHumanAimTrack(keys);
  assert.ok(result.success);
  return result.value;
}

const KEYS: IHumanAimTrackKeys = {
  start: 0,
  end: 2,
  input: "partner",
  bones: ["neck", "head"],
  weights: [0.4, 1],
  axis: { x: 0, y: 0, z: 1 },
};

test("pairs each bone with its weight, the aimed bone last at full weight", () => {
  const aim: IAutoMovieMotionHumanPreparedAim = checkedAim(KEYS);
  assert.equal(aim.type, "aim");
  assert.equal(aim.input, "partner");
  assert.deepEqual(aim.chain, [
    { bone: "neck", weight: 0.4 },
    { bone: "head", weight: 1 },
  ]);
  assert.deepEqual(aim.axis, { x: 0, y: 0, z: 1 });
  assert.equal("point" in aim, false);
  assert.deepEqual(checkedAim({ ...KEYS, point: { x: 0, y: 0.1, z: 0 } }).point, { x: 0, y: 0.1, z: 0 });
});

test("refuses weights that miss a bone, end short of 1 or leave [0, 1]", () => {
  for (const weights of [[1], [0.4, 0.8], [-0.1, 1], [1.2, 1]])
  {
    const result: ReturnType<typeof prepareHumanAimTrack> =
      prepareHumanAimTrack({ ...KEYS, weights }, { subject: "reader", offset: 7 });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]!.axis, "weights");
    assert.equal(result.errors[0]!.performer, "reader");
    assert.equal(result.errors[0]!.location?.filmTime, 7);
  }
  // The ends of the range are admitted.
  assert.equal(checkedAim({ ...KEYS, weights: [0, 1] }).chain[0]!.weight, 0);
});

/**
 * A prepared read keeps the earlier tracks a demanded aim depends on and
 * includes the final key of a track that reaches the motion's end.
 *
 * Scenarios:
 *
 * 1. An aim writes the spine and head. An arm-only read matches the spine of
 *    the whole pose with a neck rotation laid before the aim. A later head
 *    aim's separate input can be omitted from the arm-only read.
 * 2. Adjacent root tracks meet at half a second. Exactly the second owns the
 *    seam, its final key is read at one second, and a zero-width track at one
 *    second writes nothing.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the aim dependencies and the exact track boundaries pinned by the case.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public prepared evaluator with explicit root, joint and live aim tracks and reordered sample seconds.
 * @evidence contracts/development/testing.md#independent-expectations The whole pose is the reference for the requested spine dependency, and a separate read without the neck track demonstrates that the neck affects the aim. The seam and final positions are values of authored keys.
 */
describe("prepared track demand", () => {
  test("keeps the tracks a demanded aim reads and the final key of a track at the end", async () => {
    const body = await humanFixtureBody("m-average");
    const { posture, pose } = motionActionContext(body, {}).entry;
    const head = body.poseResolution.resolveMap(
      pose,
    )[AutoMovieEngineBoneIndex.head]!
      .worldPosition;
    const rotation = AutoMovieEngineQuaternion.identity();
    const zero = { x: 0, y: 0, z: 0 };
    const target: IAutoMovieMotionFrameSample = {
      transform: {
        position: { x: head.x + 0.5, y: head.y, z: head.z + 2 },
        rotation,
      },
      velocity: zero,
      angularVelocity: zero,
      acceleration: zero,
    };
    const neck = prepareHumanJointTrack({
      start: 0,
      end: 1,
      bone: "neck",
      blend: "replace",
      angles: [{ type: "stop", time: 0, value: { x: 16, y: 0, z: 0 } }],
    });
    const aim = {
      ...checkedAim({
        start: 0,
        end: 1,
        input: "aim",
        bones: ["spine", "head"],
        weights: [0.5, 1],
        axis: { x: 0, y: 0, z: 1 },
      }),
      source: 0,
    };
    const later = {
      ...checkedAim({
        start: 0,
        end: 1,
        input: "look",
        bones: ["head"],
        weights: [1],
        axis: { x: 0, y: 0, z: 1 },
      }),
      source: 1,
    };
    const motion: IAutoMovieMotionHumanPrepared = {
      ...preparedMotion.of([neck, aim, later]),
      inputs: [
        { name: "aim", target: { type: "world", transform: target.transform } },
        { name: "look", target: { type: "world", transform: target.transform } },
      ],
    };
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const withoutNeck = AutoMovieMotionHumanEvaluator.prepareRead(body, {
      ...motion,
      tracks: [aim, later],
    });
    const spine = read(0.4, [target, target], undefined, posture).joints.spine!;
    const neutral = withoutNeck(
      0.4,
      [target, target],
      undefined,
      posture,
    ).joints.spine!;
    assert.ok(spine.some((angle: number, i: number): boolean =>
        !nclose(angle, neutral[i]!, 1e-3),
      ), "turning the neck first changes the spine's share of the aim");
    for (const time of [0.8, 0.1, 0.4, 0.8]) {
      const partial = read(time, [target], ["leftArm"], posture).joints.spine;
      assert.ok(partial !== undefined && partial.every((angle: number, i: number): boolean =>
          nclose(angle, spine[i]!, 1e-9),
        ), `arm projection keeps the spine aim and its earlier neck at ${time} s`);
    }

    function root(start: number, end: number, from: number, to: number): IAutoMovieMotionHumanPreparedRoot {
      return prepareHumanRootTrack({
        start,
        end,
        position: [
          { type: "stop", time: start, value: { ...zero, x: from } },
          ...(start === end ? [] : [
            { type: "stop" as const, time: end, value: { ...zero, x: to } },
          ]),
        ],
        rotation: [{ type: "stop", time: start, value: rotation }],
      });
    }
    const place = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      preparedMotion.of([
        root(0.5, 1, 2, 4),
        root(0, 0.5, 1, 1),
        root(1, 1, 99, 99),
      ]),
    );
    for (const [t, x] of [[1, 4], [0.499, 1], [0.5, 2], [1, 4]] as const)
      assert.ok(nclose(place(t, [], ["root"]).root.x, x, 1e-9), `root at ${t} s is ${x} m`);
  });
});
