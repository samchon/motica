import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieHumanPostureRotation,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import type { IJumpAirborneTurningTurning } from "./IJumpAirborneTurningTurning";
import type { IJumpAirborneTurningReaders } from "./IJumpAirborneTurningReaders";
import { prepareJumpAirborneTurning } from "./prepareJumpAirborneTurning";
import { motionHumanBody } from "../test/human/motionHumanBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** Rounding of a few square roots and products. */
const ROUNDING: number = 1e-12;

/** Standing still, unturned. */
const STILL: IAutoMovieMotionHumanPosture = {
  root: { x: 0, y: 0.9, z: 0 },
  yaw: 0,
  pitch: 0,
  roll: 0,
  joints: {},
  limbs: {},
};

/**
 * `prepareJumpAirborneTurning` declares a turning flight's members and owns the
 * rotation the flight pass hands back: it reads the handed rotation once, at
 * touchdown, and the landing carries that touchdown turn away by Bollo's
 * inertialization over the absorption.
 *
 * A 2 s jump touching down at 1.2 s and absorbing until 1.6 s.
 *
 * Scenarios:
 *
 * 1. No turns declare no flight members; a backward somersault is −1 turns, a left
 *    salto's frame a quarter turn about +Y.
 * 2. Handed a 60-degree turn about +X, the turning reads it once, at touchdown:
 *    through the absorption the landing turns by inertializeOffset(60, 0, 0.4,
 *    t − 1.2), and before or after it the posture is unchanged.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names declared somersault members, the salto frame, the single touchdown read and the inertialized landing turn.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the turning of a stored body for no, backward and left somersaults and samples its landing reader around the absorption with a counted rotation source.
 * @evidence contracts/development/testing.md#independent-expectations A backward somersault is −1 turns and a left salto's frame the 90-degree quaternion about +Y; at 1.4 s the landing turn equals the engine's inertialized offset of 60 degrees 0.2 s into 0.4 s.
 */
describe("prepareJumpAirborneTurning", () => {
  const body = motionHumanBody("m-average");
  const backward: IJumpAirborneTurningTurning = prepareJumpAirborneTurning(
    body,
    { somersault: 1, way: "backward" },
    0.5,
    1.2,
    2,
    1.6,
  );

  test("declares the flight members of the authored turns", () => {
    assert.equal(
      prepareJumpAirborneTurning(body, undefined, 0.5, 1.2, 2, 1.6).flight,
      undefined,
    );
    const back = backward.flight?.momentum;
    assert.ok(back?.kind === "turns");
    assert.equal(back.somersault, -1);
    const left = prepareJumpAirborneTurning(
      body,
      { somersault: 1, way: "left" },
      0.5,
      1.2,
      2,
      1.6,
    ).flight?.momentum;
    assert.ok(left?.kind === "turns" && left.frame !== undefined);
    const quarter: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90);
    const dot: number =
      left.frame.x * quarter.x +
      left.frame.y * quarter.y +
      left.frame.z * quarter.z +
      left.frame.w * quarter.w;
    assert.ok(Math.abs(Math.abs(dot) - 1) <= ROUNDING, "a quarter turn about +Y");
  });

  test("reads the handed turn once at touchdown and carries it away over the absorption", () => {
    const asked: number[] = [];
    const turn: IAutoMovieHumanPostureRotation = {
      about: { x: 0, y: 1, z: 1 },
      turn: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(60),
    };
    const readers: IJumpAirborneTurningReaders = requireMotionValue(
      backward.turned((seconds: number): IAutoMovieHumanPostureRotation => {
        asked.push(seconds);
        return turn;
      }),
    );
    const at = (t: number): IAutoMovieMotionHumanPosture => readers.landed(STILL, t);
    const decayed: number =
      AutoMovieEngineMotionSampling.prepareInertializeOffset(60, 0, 0.4)(0.2).value;
    const mid: IAutoMovieMotionHumanPosture = at(1.4);
    assert.equal(at(1.1), STILL, "before touchdown");
    assert.equal(at(1.7), STILL, "after the absorption");
    assert.equal(asked.length, 1);
    assert.ok(nclose(asked[0]!, 1.2, ROUNDING), "read at touchdown");
    assert.ok(mid.rotation !== undefined);
    assert.ok(
      nclose(
        (2 * Math.acos(Math.min(1, Math.abs(mid.rotation.turn.w))) * 180) / Math.PI,
        decayed,
        1e-9,
      ),
    );
  });
});
