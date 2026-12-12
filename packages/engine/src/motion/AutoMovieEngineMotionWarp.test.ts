import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieEngineMotionWarp, AutoMovieEngineQuaternion } from "../index";
import {
  type IAutoMovieMotionWarp,
  type IAutoMovieQuaternion,
  type IAutoMovieRigidTransform,
  type IAutoMovieVector3,
} from "@automovie/interface";
import { nclose, vclose } from "@automovie/config";

describe("AutoMovieEngineMotionWarp.admit", (): void => {
  /**
   * `AutoMovieEngineMotionWarp.admit` refuses a warp that bends its authored path
   * further than the declared share of its travel or the declared turn, with the
   * asked amount and the limit, and admits one within both.
   *
   * Scenarios:
   *
   * 1. A 0.3 m translation over 2 m of travel with a 0.2 stretch limit (0.4 m)
   *    and a 10 degree turn within 15 is admitted.
   * 2. A 0.5 m translation, (0.3, 0, 0.4), asks more than 0.4 m: refused as
   *    `stretch`, asked 0.5, limit 0.4.
   * 3. A 20 degree turn within the stretch limit is refused as `turn`, asked 20,
   *    limit 15.
   * 4. Exact bounds are admitted. Stretch takes priority if both limits fail.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names both limits, their boundaries and the order of refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public admit operation with feasible and infeasible displacements and checks the reported violated bound.
   * @evidence contracts/development/testing.md#independent-expectations Uses a 3-4-5 displacement, the known travel times the stated share and the absolute yaw.
   */
  test("`AutoMovieEngineMotionWarp.admit` refuses a warp that bends its authored path further than the declared share of its travel or the declared turn, with the asked amount and the limit, and admits one within both", (): void => {
    const limits: AutoMovieEngineMotionWarp.IAdmitLimits = {
      stretch: 0.2,
      turn: 15,
    };

    // 1.
    assert.deepEqual(
      AutoMovieEngineMotionWarp.admit(
        { translation: { x: 0, y: 0, z: 0.3 }, yaw: 10 },
        2,
        limits,
      ),
      { success: true, value: { translation: { x: 0, y: 0, z: 0.3 }, yaw: 10 } },
      "a warp within both limits is admitted",
    );

    // 2.
    const far: AutoMovieEngineMotionWarp.IAdmission = AutoMovieEngineMotionWarp.admit(
        { translation: { x: 0.3, y: 0, z: 0.4 }, yaw: -20 },
        2,
        limits,
      );
    assert.ok(
      far.success === false &&
        far.errors[0]!.cause === "stretch" &&
        Math.abs(far.errors[0]!.asked - 0.5) <= 1e-12 &&
        Math.abs(far.errors[0]!.limit - 0.4) <= 1e-12,
      "a stretch beyond the limit is refused with both amounts",
    );

    // 3.
    const turned: AutoMovieEngineMotionWarp.IAdmission = AutoMovieEngineMotionWarp.admit(
        { translation: { x: 0, y: 0, z: 0.1 }, yaw: -20 },
        2,
        limits,
    );
    assert.ok(
      !turned.success &&
        turned.errors[0]!.cause === "turn" &&
        turned.errors[0]!.asked === 20 &&
        turned.errors[0]!.limit === 15,
      "a turn beyond the limit is refused",
    );
    assert.deepEqual(turned.value, { translation: { x: 0, y: 0, z: 0 }, yaw: 0 });

    assert.deepEqual(
      AutoMovieEngineMotionWarp.admit(
        { translation: { x: 0, y: 0.4, z: 0 }, yaw: -15 },
        2,
        limits,
      ),
      { success: true, value: { translation: { x: 0, y: 0.4, z: 0 }, yaw: -15 } },
      "both exact limits are admitted",
    );
  });
});

describe("AutoMovieEngineMotionWarp", (): void => {
  /**
   * The engine's warp owner computes a masked displacement onto a target, its
   * shares over a window, a skew share by path length, a per-axis scale, and
   * applies them.
   *
   * Scenarios:
   *
   * 1. A landing at (1, 0, 2) heading 170 degrees and a target at (3, 1, −1)
   *    heading −160 degrees give the turn 30 degrees (wrapped, not −330) and
   *    the translation (2, 1, −3). With a pivot, the landing point turned about
   *    it by the turn plus the translation is the target.
   * 2. `face` turns to the heading from the landing point toward the target's
   *    origin; a target on the landing's vertical keeps the landing's heading.
   * 3. A mask weighs the translation in the target frame's axes and the turn by
   *    its rotation weight.
   * 4. The share is 0 before the window, 1 from the landing on, and
   *    10u³ − 15u⁴ + 6u⁵ inside; the turn's share at rate 2 is complete at the
   *    window's middle.
   * 5. Over a path that runs 0.3 m along +X for 1 s, halts for 1 s and runs
   *    0.1 m along +Z for 1 s, the skew share is the length travelled over
   *    0.4 m: 0.375 at 0.5 s, 0.75 throughout the halt, 1 at the end; a still
   *    path takes the time share. Only preparation reads path points. A
   *    nonadvancing window or nonpositive sample step fails there.
   * 6. A scale from (0, 0, 0) through (1, 0, 2) onto (2, 0.5, 1) gives factors
   *    (2, 1, 0.5) and leaves the 0.5 m along y, which the path does not
   *    travel, as residual.
   * 7. A prepared displacement stays bound while applying weights to live
   *    points and rotations. Turning about world +Y preserves pitch.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the wrap, the pivot, the facing turn, the mask, the shares, the skew over a halt, the scale and the application.
   * @evidence contracts/development/testing.md#behavioral-verification Calls each public member on stated frames and paths and reads the results.
   * @evidence contracts/development/testing.md#independent-expectations Expected values are differences of the stated headings and points, the minimum-jerk polynomial, path lengths summed by hand and the ratios of travels.
   */
  test("computes, shares and applies a masked displacement onto a target", (): void => {
    const yaw: (degrees: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
    const heading = (q: IAutoMovieQuaternion): number => {
      const f: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(q, {
        x: 0,
        y: 0,
        z: 1,
      });
      return (Math.atan2(f.x, f.z) * 180) / Math.PI;
    };
    const landing: IAutoMovieRigidTransform = {
      position: { x: 1, y: 0, z: 2 },
      rotation: yaw(170),
    };
    const target: IAutoMovieRigidTransform = {
      position: { x: 3, y: 1, z: -1 },
      rotation: yaw(-160),
    };

    // 1. The wrapped turn, the translation and the pivot's identity.
    const plain: IAutoMovieMotionWarp.IDisplacement =
      AutoMovieEngineMotionWarp.prepareDisplacement()(landing, target);
    assert.ok(
      nclose(plain.yaw, 30, 1e-9) &&
        vclose(plain.translation, { x: 2, y: 1, z: -3 }, 1e-12),
      "the turn wraps and the translation is the difference",
    );
    const pivot: IAutoMovieVector3 = { x: 0.5, y: 0, z: 1.2 };
    const pivoted: IAutoMovieMotionWarp.IDisplacement =
      AutoMovieEngineMotionWarp.prepareDisplacement(undefined, pivot)(
        landing,
        target,
      );
    const cos30: number = Math.sqrt(3) / 2;
    assert.ok(
      vclose(
        pivoted.translation,
        {
          x: 3 - (0.5 + 0.5 * cos30 + 0.4),
          y: 1,
          z: -1 - (1.2 - 0.25 + 0.8 * cos30),
        },
        1e-12,
      ),
      "the point turned about the pivot and moved lands on the target",
    );

    // 2. The facing turn.
    const face: ReturnType<typeof AutoMovieEngineMotionWarp.prepareDisplacement> =
      AutoMovieEngineMotionWarp.prepareDisplacement({ turn: "face" });
    const faced: IAutoMovieMotionWarp.IDisplacement = face(landing, target);
    const toward: number = (Math.atan2(2, -3) * 180) / Math.PI;
    assert.ok(
      nclose(faced.yaw, toward - 170, 1e-9) &&
        nclose(
          face(landing, { ...target, position: { x: 1, y: 3, z: 2 } }).yaw,
          0,
          1e-12,
        ),
      "`face` turns toward the target's origin",
    );

    // 3. The mask in the target frame's axes.
    const masked: IAutoMovieMotionWarp.IDisplacement =
      AutoMovieEngineMotionWarp.prepareDisplacement({
        translation: { x: 1, y: 0, z: 0.5 },
        rotation: 0.25,
      })(landing, { ...target, rotation: yaw(90) });
    assert.ok(
      nclose(masked.yaw, -20, 1e-9) &&
        vclose(masked.translation, { x: 1, y: 0, z: -3 }, 1e-12),
      "the mask weighs the target frame's axes and the turn",
    );

    // 4. The shares.
    const jerk = (u: number): number => u * u * u * (10 - 15 * u + 6 * u * u);
    const share: (t: number) => number = AutoMovieEngineMotionWarp.prepareShare(
      1,
      3,
    );
    const turn: (t: number) => number = AutoMovieEngineMotionWarp.prepareTurn(
      1,
      3,
      2,
    );
    assert.ok(
      share(0.5) === 0 &&
        share(1) === 0 &&
        share(3) === 1 &&
        share(3.5) === 1 &&
        [1.3, 2, 2.6].every((t: number): boolean =>
          nclose(share(t), jerk((t - 1) / 2), 1e-12),
        ),
      "the share is the minimum-jerk polynomial inside the window",
    );
    assert.ok(
      turn(1) === 0 &&
        turn(2) === 1 &&
        turn(3) === 1 &&
        nclose(turn(1.5), jerk(0.5), 1e-12),
      "a rate of 2 completes the turn at the window's middle",
    );

    // 5. The skew share over a halt.
    const sampled: number[] = [];
    function path(t: number): IAutoMovieVector3 {
      sampled.push(t);
      return {
        x: 0.3 * Math.min(1, Math.max(0, t)),
        y: 0,
        z: 0.1 * Math.min(1, Math.max(0, t - 2)),
      };
    }
    const prepared: ReturnType<typeof AutoMovieEngineMotionWarp.prepareSkew<never>> = AutoMovieEngineMotionWarp.prepareSkew(
      path,
      0,
      3,
      0.25,
    );
    assert.ok(prepared.success);
    const skew: (t: number) => number = prepared.value;
    const baked: number = sampled.length;
    assert.ok(
      baked === 13 &&
        sampled[0] === 0 &&
        sampled[12] === 3 &&
        nclose(skew(2.5), 0.875, 1e-12) &&
        nclose(skew(0.5), 0.375, 1e-12) &&
        nclose(skew(1.2), 0.75, 1e-12) &&
        Object.is(skew(1.9), skew(1.2)) &&
        skew(3) === 1 &&
        skew(-1) === 0 &&
        sampled.length === baked,
      "the skew share is the length travelled",
    );
    const stationary: ReturnType<typeof AutoMovieEngineMotionWarp.prepareSkew<never>> = AutoMovieEngineMotionWarp.prepareSkew(
      (): IAutoMovieVector3 => ({ x: 1, y: 2, z: 3 }),
      0,
      2,
      0.1,
    );
    assert.ok(stationary.success);
    const still: (t: number) => number = stationary.value;
    assert.ok(
      nclose(still(0.6), jerk(0.3), 1e-12),
      "a still path takes the time share",
    );
    const late: ReturnType<typeof AutoMovieEngineMotionWarp.prepareSkew<never>> = AutoMovieEngineMotionWarp.prepareSkew(path, 1, 1, 0.1);
    const zero: ReturnType<typeof AutoMovieEngineMotionWarp.prepareSkew<never>> = AutoMovieEngineMotionWarp.prepareSkew(path, 1, 2, 0);
    assert.ok(
      !late.success && late.value === null && late.errors[0]!.cause === "end" &&
        late.errors[0]!.reason.includes("advancing window") &&
        !zero.success && zero.value === null && zero.errors[0]!.cause === "step" &&
        zero.errors[0]!.reason.includes("positive step") &&
        sampled.length === baked,
      "skew requires positive window and step before reading the path",
    );

    // 6. The scale and its residual.
    const scaled: IAutoMovieMotionWarp.IScale = AutoMovieEngineMotionWarp.scale(
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 2 },
      { x: 2, y: 0.5, z: 1 },
    );
    assert.ok(
      vclose(scaled.factors, { x: 2, y: 1, z: 0.5 }, 1e-12) &&
        vclose(scaled.rest, { x: 0, y: 0.5, z: 0 }, 1e-12),
      "the scale maps the travel and leaves the untravelled axis",
    );

    // 7. Applying a share.
    const warp: IAutoMovieMotionWarp.IDisplacement = {
      translation: { x: 0.4, y: -0.2, z: 1 },
      yaw: 60,
    };
    const apply: ReturnType<typeof AutoMovieEngineMotionWarp.prepareApply> =
      AutoMovieEngineMotionWarp.prepareApply(warp);
    const rotate: ReturnType<typeof AutoMovieEngineMotionWarp.prepareRotate> =
      AutoMovieEngineMotionWarp.prepareRotate(warp);
    const pitch: (degrees: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });
    const pitched: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      yaw(10),
      pitch(20),
    );
    warp.translation.x = 2;
    warp.yaw = 0;
    const turned: IAutoMovieQuaternion = rotate(pitched, 0.5);
    const up = (q: IAutoMovieQuaternion): number =>
      AutoMovieEngineQuaternion.rotateVector(q, { x: 0, y: 0, z: 1 }).y;
    assert.ok(
      vclose(
          apply({ x: 1, y: 1, z: 1 }, 0.25),
          { x: 1.1, y: 0.95, z: 1.25 },
          1e-12,
        ) &&
          nclose(heading(turned), 40, 1e-9) &&
          nclose(up(turned), -Math.sin(Math.PI / 9), 1e-12),
      "apply adds the share and rotate turns the heading only",
    );
  });
});
