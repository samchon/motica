import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieIntegrateAirborneRotation,
  IAutoMovieResult,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieJointPose,
  IAutoMovieMotionInterval,
  IAutoMovieQuaternion,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieSkeleton,
  IAutoMovieSolveAirborneTakeoff,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionAirborneRotation,
  AutoMovieEngineMotionAirborneTakeoff,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "../index";
import { PhysicalModelFixtures } from "../internal/test/engine/PhysicalModelFixtures";

function admitFlight(
  props: Parameters<typeof AutoMovieEngineMotionAirborneRotation.prepareIntegrate>[0],
) {
  const result = AutoMovieEngineMotionAirborneRotation.prepareIntegrate(props);
  assert.ok(result.success);
  return result.value;
}

/** One degree, in radians. */
const DEGREE: number = Math.PI / 180;

/** The mirror relation holds to a thousandth of the size of the effect. */
const MIRROR: number = 1e-3;

/**
 * The straight body of a layout: both arms lowered 80 degrees from the rig's
 * T-pose to the sides, and each arm raised sideways by a further angle.
 *
 * The sign of upper-arm abduction that lowers the left hand, and the sign that
 * mirrors the right arm across the sagittal plane, are read from the posed
 * hands rather than assumed, so a test does not rest on a sign convention.
 *
 * @param rig The symmetric rig that is posed.
 * @returns The posed bones for an extra raise of the left and right arm,
 *   degrees.
 */
function layoutOf(
  rig: IAutoMovieSkeleton,
): (left: number, right: number) => IAutoMovieResolvedBones {
  const pose: ReturnType<typeof AutoMovieEngineKinematics.prepareResolvePose> =
    AutoMovieEngineKinematics.prepareResolvePose(rig);
  const rest: IAutoMovieResolvedBone[] = pose({
    skeleton: rig.id,
    root: null,
    joints: [],
  });
  const slots: readonly number[] = rest.map(
    (bone: IAutoMovieResolvedBone): number =>
      AutoMovieEngineBoneIndex[bone.bone],
  );
  const leftHand: number = AutoMovieEngineBoneIndex.leftHand;
  const rightHand: number = AutoMovieEngineBoneIndex.rightHand;
  function posed(joints: IAutoMovieJointPose[]): IAutoMovieResolvedBones {
    const bones: IAutoMovieResolvedBone[] = pose({
      skeleton: rig.id,
      root: null,
      joints,
    });
    const resolved: (IAutoMovieResolvedBone | undefined)[] = [];
    for (let index: number = 0; index < slots.length; ++index)
      resolved[slots[index]!] = bones[index];
    return resolved;
  }
  function arms(left: number, right: number): IAutoMovieJointPose[] {
    return [
      { bone: "leftUpperArm", flexion: 0, abduction: left, twist: 0 },
      { bone: "rightUpperArm", flexion: 0, abduction: right, twist: 0 },
    ];
  }
  const lower: number =
    posed(arms(80, 0))[leftHand]!.worldPosition.y <
    posed(arms(-80, 0))[leftHand]!.worldPosition.y
      ? 1
      : -1;
  const reference: IAutoMovieVector3 =
    posed(arms(lower * 40, 0))[leftHand]!.worldPosition;
  function miss(sign: number): number {
    return AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(
        posed(arms(0, sign * lower * 40))[rightHand]!.worldPosition,
        { x: -reference.x, y: reference.y, z: reference.z },
      ),
    );
  }
  const mirror: number = miss(-1) < miss(1) ? -1 : 1;
  return (left: number, right: number): IAutoMovieResolvedBones =>
    posed(arms(lower * (80 - left), mirror * lower * (80 - right)));
}

/** The chart at a shifted touchdown and in a rotated reference frame. */
function chart(): void {
  const interval: IAutoMovieMotionInterval = { start: 2, end: 3.01 };
  const duration: number = interval.end - interval.start;
  const rotateX = AutoMovieEngineQuaternion.prepareAxisAngle({
    x: 1,
    y: 0,
    z: 0,
  });
  const rotateY = AutoMovieEngineQuaternion.prepareAxisAngle({
    x: 0,
    y: 1,
    z: 0,
  });
  const rotateZ = AutoMovieEngineQuaternion.prepareAxisAngle({
    x: 0,
    y: 0,
    z: 1,
  });
  const frame: IAutoMovieQuaternion = rotateZ(37);
  const unwrap = AutoMovieEngineMotionAirborneTakeoff.prepareUnwrapped(
    frame,
    interval,
  );
  let time: number = interval.start;
  const angles: IAutoMovieSolveAirborneTakeoff.IAngles = unwrap(
    (t: number): IAutoMovieQuaternion => {
      time = t;
      const u: number = (t - interval.start) / duration;
      return AutoMovieEngineQuaternion.multiply(
        frame,
        AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineQuaternion.multiply(
            rotateX(540 * u),
            rotateZ(0.2 * u / DEGREE),
          ),
          rotateY(-720 * u),
        ),
      );
    },
  );
  assert.ok(time === interval.end &&
      nclose(angles.somersault, 3 * Math.PI, 1e-12) &&
      nclose(angles.tilt, 0.2, 1e-12) &&
      nclose(angles.twist, -4 * Math.PI, 1e-12), "the shifted touchdown preserves both signed windings and the bounded tilt");
}

describe("AutoMovieEngineMotionAirborneTakeoff.prepareQuadrature", (): void => {
  /**
   * A take-off quadrature whose budget lies below the arithmetic's resolution
   * ends once every panel is resolved, as Gander and Gautschi's test ends it
   * (Adaptive Quadrature--Revisited, BIT 40 (2000), 84--101): a panel whose error
   * leaves the integral's magnitude unchanged in floating point cannot move the
   * computed sum, so it is not split again.
   *
   * The integrand is cos t over [0, 1], whose integral is sin 1. Simpson's panel
   * error is at most h^5 max|f''''| / 2880 with max|cos''''| = 1, and a panel is
   * resolved once that error is below half an ulp of the integral's magnitude
   * (about 0.84, half an ulp 5.6e-17): h at most about 0.0028, so about 362 equal
   * panels, and no more than twice as many for a refinement that splits the worst
   * panel first. Each panel reads the integrand 4 times and the first one more,
   * so 4 * 1024 + 1 reads bound it.
   *
   * Scenarios:
   *
   * 1. With a zero general budget, the error is within sixteen machine epsilons
   *    times sin 1 and the integrand runs at most 4 * 1024 + 1 times. This cap
   *    detects refinement toward machine-width panels.
   * 2. The same over a separable measure, whose aggregate's own summation roundoff
   *    is charged to the budget: the same bounds.
   * 3. A budget the arithmetic meets, 1e-10: the integral is within it of sin 1 and
   *    read fewer times than at the zero budget.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes general and separable zero-budget refinement, a positive error budget, and limits on integrand reads.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the take-off quadrature with a counted cosine callback and records both the integral and read count. The general positive-budget run must be cheaper than the general zero-budget run.
   * @evidence contracts/development/testing.md#independent-expectations The integral of cosine on [0, 1] is sin(1). Both zero-budget values must be within 16 machine epsilons times sin(1) and finish in at most 4,097 reads, a cap derived from the Simpson error's fifth-power dependence on panel width. The positive-budget error must be at most 1e-10.
   */
  test("a take-off quadrature whose budget lies below the arithmetic's resolution ends once every panel is resolved, as Gander and Gautschi's test ends it (Adaptive Quadrature--Revisited, BIT 40 (2000), 84--101)", (): void => {
    const BOUND: number = 4 * 1024 + 1;
    const exact: number = Math.sin(1);
    function run(
      tolerance: number,
      separable: boolean,
    ): { value: number; reads: number } {
      let reads: number = 0;
      const value: number[] = AutoMovieEngineMotionAirborneTakeoff.prepareQuadrature({
        start: 0,
        end: 1,
        read: (t: number): number[] => {
          ++reads;
          if (reads > BOUND) throw new Error(`read past ${BOUND} times`);
          return [Math.cos(t)];
        },
        tolerance,
        prepareError: (): AutoMovieEngineMotionAirborneTakeoff.IQuadratureError => ({
          error: (e: readonly number[]): number => Math.abs(e[0]!),
          ...(separable ? { weights: [1] } : {}),
        }),
        ...(separable
          ? {
              components: (e: readonly number[]): readonly number[] => [
                Math.abs(e[0]!),
              ],
            }
          : {}),
      });
      return { value: value[0]!, reads };
    }
    const findings: string[] = [];
    const zero: Record<"general" | "separable", number> = {
      general: 0,
      separable: 0,
    };
    for (const separable of [false, true]) {
      const label: "general" | "separable" = separable ? "separable" : "general";
      try {
        const { value, reads } = run(0, separable);
        zero[label] = reads;
        if (!(Math.abs(value - exact) <= 16 * Number.EPSILON * exact))
          findings.push(
            `${label}, zero budget: ${value} is ${Math.abs(value - exact)} from sin 1`,
          );
      } catch (error) {
        findings.push(
          `${label}, zero budget: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    const met: { value: number; reads: number } = run(1e-10, false);
    if (!(Math.abs(met.value - exact) <= 1e-10))
      findings.push(
        `budget 1e-10: ${met.value} is ${Math.abs(met.value - exact)} from sin 1`,
      );
    if (!(met.reads < zero.general))
      findings.push(
        `budget 1e-10 reads ${met.reads} times, the zero budget ${zero.general}`,
      );
    assert.deepEqual(findings, [], "a budget below resolution ends at resolution");
  });
});

test("checked quadrature stops at the refused quarter and preserves ordered notices", (): void => {
  type Finding = IAutoMovieTrajectoryIntegrationError;
  function finding(time: number, severity: Finding["severity"]): Finding {
    return {
      domain: "trajectory-integration", kind: "step-resolution", severity,
      path: "trajectory", value: time, expected: "an admitted observation",
      reason: "the trajectory reached its resolution", fix: "shorten the interval",
      time, step: 0.25, attempts: 1, location: { filmTime: time },
    };
  }
  const reads: number[] = [];
  const props: AutoMovieEngineMotionAirborneTakeoff.ICheckedQuadratureProps<Finding> = {
    start: 0, end: 1, tolerance: 0,
    read(t: number): IAutoMovieResult<readonly number[], Finding, null> {
      reads.push(t);
      const warnings: Finding[] = [finding(t, "warning")];
      return t === 0.25
        ? { success: false, value: null, errors: [finding(t, "error")], warnings }
        : { success: true, value: [2 * t], warnings };
    },
    prepareError: (): AutoMovieEngineMotionAirborneTakeoff.IQuadratureError => ({
      error: (parts: readonly number[]): number => parts[0]!,
    }),
  };
  const refused: IAutoMovieResult<number[], Finding, null> =
    AutoMovieEngineMotionAirborneTakeoff.prepareQuadratureResult(props);
  assert.ok(!refused.success);
  assert.equal(refused.value, null);
  assert.deepEqual(refused.errors, [finding(0.25, "error")]);
  assert.deepEqual(reads, [0, 0.5, 1, 0.25]);
  assert.deepEqual(refused.warnings, reads.map((t: number): Finding => finding(t, "warning")));
  const admitted: IAutoMovieResult<number[], Finding, null> =
    AutoMovieEngineMotionAirborneTakeoff.prepareQuadratureResult<Finding>({
      ...props,
      read: (t: number): IAutoMovieResult<readonly number[], Finding, null> => ({
        success: true, value: [2 * t], warnings: [finding(t, "warning")],
      }),
    });
  assert.ok(admitted.success);
  assert.ok(nclose(admitted.value[0]!, 1, 0));
  assert.deepEqual(admitted.warnings?.map((issue: Finding): number => issue.time), [0, 0.5, 1, 0.25, 0.75]);
});

describe("AutoMovieEngineMotionAirborneTakeoff.prepareUnwrapped", (): void => {
  /**
   * `AutoMovieEngineMotionAirborneTakeoff.prepareUnwrapped` reads a flight's attitude as
   * a somersault, a tilt and a twist, each unwrapped over the flight.
   *
   * Scenarios, on the engine's left-right symmetric 1.8 m stickman in a layout
   * (arms lowered to the sides) doing a pure somersault of momentum (50, 0, 0)
   * over one second:
   *
   * 1. Raising one arm 60 degrees sideways by a minimum-jerk profile over [0.1, 0.4]
   *    s produces a tilt and a twist of more than a degree each.
   * 2. Raising the other arm instead gives the mirrored tilt and twist, equal and
   *    opposite within a thousandth of their size, and the same somersault: the
   *    metamorphic relation of a sagittally symmetric body (Yeadon 1993 Part III,
   *    twist from asymmetric arm action).
   * 3. On the shifted interval [2, 3.01], the chart product Rx(3πu) Rz(0.2u)
   *    Ry(-4πu) recovers those signed endpoint angles in a rotated frame.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the observed tilt and twist from raising one arm and the reflection relation obtained by raising the other arm.
   * @evidence contracts/development/testing.md#behavioral-verification Runs the airborne integrator and unwrapped orientation reader on two prescribed arm histories of the same symmetric stickman. Both use the stated momentum and flight duration.
   * @evidence contracts/development/testing.md#independent-expectations Sagittal symmetry predicts that left and right versions have opposite tilt and twist with the same somersault. Each tilt and twist must exceed one degree for the relation to be measurable, and the mirrored residuals are bounded relative to the observed left-side magnitudes.
   */
  test("`AutoMovieEngineMotionAirborneTakeoff.prepareUnwrapped` reads a flight's attitude as a somersault, a tilt and a twist, each unwrapped over the flight", (): void => {
    chart();
    const stickman = PhysicalModelFixtures.stickman();
    const rig: IAutoMovieSkeleton = stickman.model.skeleton!;
    const model: IAutoMovieResolveCenterOfMass.IModel =
      AutoMovieEngineKinematics.resolveAutoMovieCenterOfMass(
        rig,
        stickman.profile,
      );
    const layout: (
      left: number,
      right: number,
    ) => IAutoMovieResolvedBones = layoutOf(rig);
    const interval: IAutoMovieMotionInterval = { start: 0, end: 1 };
    const identity: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    const unwrap: ReturnType<typeof AutoMovieEngineMotionAirborneTakeoff.prepareUnwrapped> =
      AutoMovieEngineMotionAirborneTakeoff.prepareUnwrapped(identity, interval);
    function attitude(
      side: "left" | "right",
    ): IAutoMovieSolveAirborneTakeoff.IAngles {
      const flight: IAutoMovieIntegrateAirborneRotation.IFlight =
        admitFlight({
          history: AutoMovieEngineMotionAirborneRotation.prepareHistory(
            model,
            (
              t: number,
            ): IAutoMovieResolvedBones => {
              const u: number = Math.max(0, Math.min(1, (t - 0.1) / 0.3));
              const up: number = 60 * (10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5);
              return side === "left" ? layout(up, 0) : layout(0, up);
            },
          ),
          ...interval,
          q0: identity,
          momentum: { x: 50, y: 0, z: 0 },
        });
      return unwrap(flight.orientation);
    }
    const left: IAutoMovieSolveAirborneTakeoff.IAngles = attitude("left");
    const right: IAutoMovieSolveAirborneTakeoff.IAngles = attitude("right");
    assert.ok(Math.abs(left.tilt) > DEGREE && Math.abs(left.twist) > DEGREE, "one raised arm tilts and twists");
    assert.ok(Math.abs(left.tilt + right.tilt) <= MIRROR * Math.abs(left.tilt) &&
        Math.abs(left.twist + right.twist) <= MIRROR * Math.abs(left.twist) &&
        Math.abs(left.somersault - right.somersault) <=
          MIRROR * Math.abs(left.somersault), "the other arm mirrors it");
  });
});
