import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieJointAxes,
  IAutoMovieJointPose,
  IAutoMoviePrepareJointRotationProjection,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import {
  AutoMovieEngineDefaultHumanoidRom,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionDistalTwist,
  AutoMovieEngineMotionJointProjection,
  AutoMovieEngineQuaternion,
  type AutoMovieEngineMotionJointProjectionPairReader,
  type AutoMovieEngineMotionWristChord,
} from "../index";

/** Hamilton product of a Z turn and 20 degrees about X. */
function wrist(turn: number): IAutoMovieQuaternion {
  const s: number = Math.sin((turn * Math.PI) / 360);
  const c: number = Math.cos((turn * Math.PI) / 360);
  const x: number = Math.sin(Math.PI / 18);
  const w: number = Math.cos(Math.PI / 18);
  return { x: c * x, y: s * x, z: s * w, w: c * w };
}

describe("AutoMovieEngineMotionDistalTwist.prepareWithProjection", (): void => {
  /**
   * A continued distal-twist solve projects each wrist demand once and skips the
   * candidates its chord bound rules out: the basin candidate whose bound lies
   * beyond the best miss and a second tie width is not projected, and the
   * crossing's boundary keeps the projection the crossing read there.
   *
   * The forearm twists about Z within ±90°, the wrist takes flexion and abduction
   * in its default range, and the request is Rz(60°) Rx(20°) from a prior twist
   * of 0. At a forearm twist t the wrist is asked Rz(60° - t) Rx(20°): at 60° it
   * shows the request exactly, so the solve crosses from 0 toward 60° and stops
   * at the edge of the 1e-6 radian band. Each wrist read is recorded by the
   * projector the solve is handed, with its chord bound.
   *
   * Scenarios:
   *
   * 1. The selected twist lies within twice the band's angle short of 60°.
   * 2. The paired projection is the projector's own answer for the selected twist's
   *    demand, to the last bit.
   * 3. No demand is projected twice.
   * 4. The forearm's far end, -90°, whose demand Rz(150°) Rx(20°) the wrist misses
   *    by over a radian, is not projected.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the read contract (each demand once, chord-ruled candidates unread) on one continued solve.
   * @evidence contracts/development/testing.md#behavioral-verification Reads a prepared distal fit with a native wrist projection wrapped to record its demands.
   * @evidence contracts/development/testing.md#independent-expectations The request is met exactly at 60°, so the band edge is 1e-6 rad short of it; the far end's demand is 150° from any wrist-only rotation's twist share.
   */
  test("a continued distal-twist solve projects each wrist demand once and skips the candidates its chord bound rules out", (): void => {
    const degrees: number = 180 / Math.PI;
    const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const axes: IAutoMovieJointAxes = {
      flexion: { x: 1, y: 0, z: 0 },
      abduction: { x: 0, y: 1, z: 0 },
      twist: { x: 0, y: 0, z: 1 },
    };
    const hand: IAutoMovieJointPose = {
      bone: "rightHand",
      flexion: 0,
      abduction: 0,
      twist: 0,
    };
    const skeleton = { id: "distal-twist-reads", bones: [] };
    const clampEffector: (joint: IAutoMovieJointPose) => IAutoMovieJointPose =
      AutoMovieEngineKinematics.prepareClampJointToSkeletonOf(
        "rightHand",
        skeleton,
      );
    const project: IAutoMoviePrepareJointRotationProjection.IProjector =
      AutoMovieEngineMotionJointProjection.prepare({
        domain: {
          bone: "rightHand",
          constraint: AutoMovieEngineDefaultHumanoidRom.rightHand!,
        },
        basis: axes,
        frame: undefined,
        clamp: clampEffector,
      });
    const reads: IAutoMovieQuaternion[] = [];
    const chord: AutoMovieEngineMotionWristChord | undefined = (
      project.withQuaternion as AutoMovieEngineMotionJointProjectionPairReader &
        AutoMovieEngineMotionJointProjection.IChorded
    ).chord;
    assert.ok(chord !== undefined, "native cardinal wrist has a chord bound");
    const recorded: AutoMovieEngineMotionJointProjectionPairReader &
      AutoMovieEngineMotionJointProjection.IChorded =
      Object.assign(
        (
          local: IAutoMovieQuaternion,
        ): IAutoMoviePrepareJointRotationProjection.IProjection => {
          reads.push(local);
          return project.withQuaternion(local);
        },
        // The recorder returns the prepared projection's own answer, so that
        // projection's chord bound stays exact for it.
        {
          chord,
        },
      );
    const fit: (
      request: AutoMovieEngineMotionDistalTwist.IRequest,
    ) => AutoMovieEngineMotionDistalTwist.IResult =
      AutoMovieEngineMotionDistalTwist.prepareWithProjection({
        lower: "rightLowerArm",
        effector: "rightHand",
        lowerBasis: { ...axes, twistPlacement: "distal" },
        lowerFrame: undefined,
        effectorRest: identity,
        effectorBasis: axes,
        effectorFrame: undefined,
        skeleton,
        clamps: {
          lower: (joint: IAutoMovieJointPose): IAutoMovieJointPose => ({
            ...joint,
            twist: Math.max(-90, Math.min(90, joint.twist ?? 0)),
          }),
          effector: clampEffector,
        },
        projectEffector: (local: IAutoMovieQuaternion): IAutoMovieJointPose => {
          reads.push(local);
          return project(local);
        },
        projectEffectorWithQuaternion: recorded,
      });
    const result: AutoMovieEngineMotionDistalTwist.IResult = fit({
      joint: { ...hand, bone: "rightLowerArm" },
      effector: hand,
      above: identity,
      rotation: wrist(60),
      reference: 0,
    });
    const selected: number = result.joint.twist ?? 0;
    const band: number = 1e-6 * degrees;

    assert.ok(
      selected < 60 && selected >= 60 - 2 * band,
      "the twist stops at the band's edge short of 60 degrees",
    );
    const fresh: IAutoMoviePrepareJointRotationProjection.IProjection =
      project.withQuaternion(result.projection.local);
    assert.ok(
      nclose(
        AutoMovieEngineQuaternion.angleAfterNormalize(
          result.projection.local,
          wrist(60 - selected),
        ),
        0,
        64 * Number.EPSILON,
      ) &&
        (["x", "y", "z", "w"] as const).every(
          (k: "x" | "y" | "z" | "w"): boolean =>
            Object.is(result.projection.quaternion[k], fresh.quaternion[k]),
        ),
      "the paired projection is the projector's own for the selected demand",
    );
    assert.ok(
      reads.every((q: IAutoMovieQuaternion, i: number): boolean =>
        reads
          .slice(i + 1)
          .every(
            (r: IAutoMovieQuaternion): boolean =>
              !(
                Object.is(q.x, r.x) &&
                Object.is(q.y, r.y) &&
                Object.is(q.z, r.z) &&
                Object.is(q.w, r.w)
              ),
          ),
      ),
      "no demand is projected twice",
    );
    assert.ok(
      reads.every(
        (q: IAutoMovieQuaternion): boolean =>
          AutoMovieEngineQuaternion.angleAfterNormalize(q, wrist(150)) > 1e-9,
      ),
      "the far end the chord bound rules out is not projected",
    );
  });
});

describe("AutoMovieEngineMotionDistalTwist continuation", (): void => {
  /** Hamilton product of a Z turn in degrees and a Y tilt in radians. */
  function turnWithTilt(turn: number, tilt: number): IAutoMovieQuaternion {
    const s: number = Math.sin((turn * Math.PI) / 360);
    const c: number = Math.cos((turn * Math.PI) / 360);
    const y: number = Math.sin(tilt / 2);
    const w: number = Math.cos(tilt / 2);
    return { x: -s * y, y: c * y, z: s * w, w: c * w };
  }

  /**
   * A wrist held at identity leaves its lower joint to turn about Z. For the
   * demand Rz(a) Ry(b) and lower twist t, the residual angle is 2 acos(cos((a -
   * t) / 2) cos(b / 2)). Projecting the prior twist of zero into the residual
   * band therefore gives max(0, a - d), where d yields a residual of b + 1e-6
   * radians.
   *
   * Scenarios:
   *
   * 1. A demand just inside the band keeps the prior twist.
   * 2. A demand just outside moves to the admitted side of the crossing within the
   *    bracket width. The residual derivative is bounded by sin(a / 2) / sin(b /
   *    2) in radians, which converts the bracket width to a residual allowance.
   *    Near d the derivative is at least sin(d / 4) cos(b / 2), which converts
   *    residual roundoff back to twist.
   * 3. The paired demand is Rz(a - t) Ry(b) and the projected wrist is identity. The
   *    two quaternion products and angle reads allow 64 binary64 rounding units
   *    in radians.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers keeping a prior twist inside the residual band, its nearest feasible correction and the paired wrist rotation.
   * @evidence contracts/development/testing.md#behavioral-verification Reuses a prepared solve with a fixed wrist projector and nearby analytic demands. It reads the selected twist and reconstructs the paired orientation.
   * @evidence contracts/development/testing.md#independent-expectations The scalar residual is twice acos of cos((a-t)/2) times cos(b/2). Independent derivative bounds convert bracket width and roundoff into angle tolerances, so an interior keep differs from an edge correction.
   */
  test("projects the prior twist into the residual band", (): void => {
    const degrees: number = 180 / Math.PI;
    const tilt: number = 0.277;
    const error: number = 1e-6;
    const d: number =
      4 *
      Math.asin(
        Math.sqrt(
          (Math.sin(tilt / 2 + error / 4) * Math.sin(error / 4)) /
            Math.cos(tilt / 2),
        ),
      ) *
      degrees;
    const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const axes: IAutoMovieJointAxes = {
      flexion: { x: 1, y: 0, z: 0 },
      abduction: { x: 0, y: 1, z: 0 },
      twist: { x: 0, y: 0, z: 1 },
    };
    const hand: IAutoMovieJointPose = {
      bone: "rightHand",
      flexion: 0,
      abduction: 0,
      twist: 0,
    };
    const solve: (
      request: AutoMovieEngineMotionDistalTwist.IRequest,
    ) => AutoMovieEngineMotionDistalTwist.IResult =
      AutoMovieEngineMotionDistalTwist.prepareWithProjection({
        lower: "rightLowerArm",
        effector: "rightHand",
        lowerBasis: { ...axes, twistPlacement: "distal" },
        lowerFrame: undefined,
        effectorRest: identity,
        effectorBasis: axes,
        effectorFrame: undefined,
        skeleton: { id: "fixed-wrist", bones: [] },
        clamps: {
          lower: (joint: IAutoMovieJointPose): IAutoMovieJointPose => ({
            ...joint,
            twist: Math.max(-90, Math.min(90, joint.twist ?? 0)),
          }),
          effector: (): IAutoMovieJointPose => hand,
        },
        projectEffector: (): IAutoMovieJointPose => hand,
      });
    function fit(a: number): AutoMovieEngineMotionDistalTwist.IResult {
      return solve({
        joint: { ...hand, bone: "rightLowerArm" },
        effector: hand,
        above: identity,
        rotation: turnWithTilt(a, tilt),
        reference: 0,
      });
    }
    const excess: number = 0.001;
    const outsideTurn: number = d + excess;
    const bracketDegrees: number = error * degrees;
    const angleRoundoff: number = 64 * Number.EPSILON;
    const slopeFloor: number = Math.sin(d / (4 * degrees)) * Math.cos(tilt / 2);
    const twistRoundoff: number = (angleRoundoff * degrees) / slopeFloor;
    const residualSlope: number =
      Math.sin(outsideTurn / (2 * degrees)) / Math.sin(tilt / 2);
    const residualTolerance: number = residualSlope * error + angleRoundoff;
    const inside: AutoMovieEngineMotionDistalTwist.IResult = fit(d - excess);
    const outside: AutoMovieEngineMotionDistalTwist.IResult = fit(outsideTurn);
    const selected: number = outside.joint.twist ?? 0;
    const demand: IAutoMovieQuaternion = turnWithTilt(
      outsideTurn - selected,
      tilt,
    );

    assert.ok(inside.joint.twist === 0, "keep the prior twist within the band");
    assert.ok(
      selected >= excess - twistRoundoff &&
        selected <= excess + bracketDegrees + twistRoundoff &&
        nclose(
          AutoMovieEngineQuaternion.angleAfterNormalize(
            outside.projection.local,
            outside.projection.quaternion,
          ),
          tilt + error,
          residualTolerance,
        ),
      "move only to the feasible edge",
    );
    assert.ok(
      nclose(
        AutoMovieEngineQuaternion.angleAfterNormalize(
          outside.projection.local,
          demand,
        ),
        0,
        angleRoundoff,
      ) &&
        nclose(
          AutoMovieEngineQuaternion.angleAfterNormalize(
            outside.projection.quaternion,
            identity,
          ),
          0,
          angleRoundoff,
        ),
      "pair the selected lower twist with its actual wrist demand",
    );
  });
});
