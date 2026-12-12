import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieJointPose,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
} from "../index";
import {
  prepareHumanLimbSeeds,
} from "../internal/action-preparation/prepareHumanLimbSeeds";
import {
  prepareHumanPlan,
} from "../internal/action-preparation/prepareHumanPlan";
import { ZERO } from "../internal/reference-frames/ZERO";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedCurve } from "../internal/test/motions/preparedCurve";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { humanFixture } from "../internal/test/human/fixtures/humanFixture";

/**
 * A prepared evaluator reads each track's polynomial and layers its posture.
 *
 * Scenarios:
 *
 * 1. A cubic joint track reads its own polynomial inside a segment, and holds
 *    its end values before its first key and after its last.
 * 2. The second of two segments owns the key they share.
 * 3. A root track turns its position and its heading with its live input.
 * 4. Adding tracks sum; a weight of one half halves an added track and blends a
 *    replacing hinge halfway.
 * 5. A track writes nothing outside its window.
 * 6. One prepared reader gives equal results in order, reversed and shuffled.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the polynomial, input frame, layering, window and replay cases.
 * @evidence contracts/development/testing.md#behavioral-verification Reads prepared joint and root tracks through the public evaluator.
 * @evidence contracts/development/testing.md#independent-expectations Derives the pose from the cubic, the cart transform and the weighted hinge angles.
 */
describe("perform evaluator tracks", () => {
  const ZEROS: readonly number[] = [0, 0, 0, 0, 0, 0, 0, 0];

  /** A knee held at a flexion. */
  function joint(
    flexion: number,
    blend: "replace" | "add",
    weight?: number,
  ): IAutoMovieMotionHumanPreparedTrack {
    return {
      type: "joint",
      bone: "rightLowerLeg",
      start: 0,
      end: 1,
      blend,
      angles: preparedCurve.held(flexion, 0, 0),
      ...(weight === undefined ? {} : { weight: preparedCurve.held(weight) }),
    };
  }

  test("A prepared evaluator reads each track's polynomial and layers its posture", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    function prepareKnee(
      tracks: readonly IAutoMovieMotionHumanPreparedTrack[],
      end: number = 1,
    ): (t: number) => number | undefined {
      const inputs: readonly IAutoMovieMotionFrameSample[] = [];
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, {
        ...preparedMotion.part({ tracks }),
        end,
        interrupts: {},
      });
      return (t: number): number | undefined =>
        read(t, inputs).joints.rightLowerLeg?.[0];
    }

    // The segments use their own seconds. The last segment starts and ends at
    // 50, but extrapolating it past the last key at 1 would give a larger angle.
    const curved: IAutoMovieMotionHumanPreparedTrack = {
      type: "joint",
      bone: "rightLowerLeg",
      start: 0,
      end: 1.25,
      blend: "replace",
      angles: {
        times: [0.25, 0.75, 1],
        width: 3,
        degree: 3,
        coefficients: [1, 2, 3, 4, ...ZEROS, 50, -1, 4, 0, ...ZEROS],
      },
    };
    const knee: (t: number) => number | undefined = prepareKnee(
      [curved],
      curved.end,
    );
    const t: number = 0.3;
    assert.ok(nclose(knee(0.55)!, 1 + 2 * t + 3 * t ** 2 + 4 * t ** 3), "a segment reads its polynomial in its own seconds");
    assert.ok(nclose(knee(0)!, 1), "held before the first key");
    assert.ok(nclose(knee(0.75)!, 50), "the later segment owns its key");
    assert.ok(nclose(knee(1)!, 50), "held at the last key");
    assert.ok(nclose(knee(1.125)!, 50), "held after the last key");

    // A root a metre ahead of a cart turned 90 degrees at (1, 0, 2).
    const cart: string = "cart";
    const turn = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
    const cartFrames: readonly IAutoMovieMotionFrameSample[] = [
      {
        transform: {
          position: { x: 1, y: 0, z: 2 },
          rotation: turn(90),
        },
        velocity: ZERO,
        angularVelocity: ZERO,
        acceleration: ZERO,
      },
    ];
    const readRiding = AutoMovieMotionHumanEvaluator.prepareRead(body, {
      ...preparedMotion.part({
        inputs: [{ name: cart, target: { type: "root", entity: cart } }],
        tracks: [
          {
            type: "root",
            start: 0,
            end: 1,
            input: cart,
            source: 0,
            position: preparedCurve.held(0, 0, 1),
            rotation: preparedCurve.yaw(1, 60),
          },
        ],
      }),
      end: 1,
      interrupts: {},
    });
    const riding: IAutoMovieMotionHumanPosture = readRiding(0.5, cartFrames);
    assert.ok(vclose(riding.root, { x: 2, y: 0, z: 2 }) && nclose(riding.yaw, 120), "the root rides its input");

    const base: IAutoMovieMotionHumanPreparedTrack = joint(40, "replace");
    assert.ok(nclose(prepareKnee([base, joint(10, "add")])(0.5)!, 50), "added angles sum");
    assert.ok(nclose(prepareKnee([base, joint(10, "add", 0.5)])(0.5)!, 45), "a weight scales an added track");
    assert.ok(nclose(prepareKnee([base, joint(60, "replace", 0.5)])(0.5)!, 50), "a weight blends a replacing hinge");
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "steady"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "steady", length: 1, fixed: true }],
    }));
    const added: ReturnType<typeof AutoMovieMotionHumanPose.add> = AutoMovieMotionHumanPose.add(context, {
      phases,
      start: "start",
      end: "end",
      rise: 0.25,
      fall: 0.25,
      peak: 0.5,
      angles: { rightLowerLeg: [20, 0, 0] },
    });
    assert.ok(added.success);
    const authored: ReturnType<typeof prepareKnee> = prepareKnee([base, ...added.value.tracks]);
    assert.ok(nclose(authored(0.25)!, 50) && nclose(authored(0.75)!, 50), "an authored add reaches half weight at the end of its rise");
    const windowed: (t: number) => number | undefined = prepareKnee([
      joint(20, "replace"),
      { ...base, start: 0.2, end: 0.4 },
    ]);
    assert.ok(nclose(windowed(0.2)!, 40), "a track writes at its start");
    assert.ok(nclose(windowed(0.4)!, 20), "a track stops at its end");
    assert.ok(nclose(windowed(0.5)!, 20), "a track leaves the underlying knee after its window");

    const seconds: readonly number[] = [0, 0.2, 0.4, 0.55, 0.75, 0.9, 1];
    const forward: (number | undefined)[] = seconds.map(knee);
    assert.deepEqual([...seconds].reverse().map(knee).reverse(), forward, "a reversed read is equal");
    const shuffled: (number | undefined)[] = [];
    for (const i of [3, 0, 6, 2, 5, 1, 4]) shuffled[i] = knee(seconds[i]!);
    assert.deepEqual(shuffled, forward, "a shuffled read is equal");
  });
});

/**
 * Keep both fitted legs on their own joint names when replaying a still window.
 *
 * Scenarios:
 * 1. Prepare independently posed left and right ankle goals from a bent stance.
 * 2. Replay the held fit over straight authored leg joints, in and out of order.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes the distinct entry legs and the still-window replay.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the static fit and reads it through the evaluator's goals track.
 * @evidence contracts/development/testing.md#independent-expectations Uses the ankles of a separately authored pose as the targets and expected displayed points.
 */
describe("perform prepared kept legs", () => {
  test("Keep both fitted legs on their own joint names when replaying a still window", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const stance: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      limbs: {},
      joints: {
        ...standing.entry.posture.joints,
        leftUpperLeg: [28, 0, 0],
        leftLowerLeg: [56, 0, 0],
        leftFoot: [28, 0, 0],
        rightUpperLeg: [17, 0, 0],
        rightLowerLeg: [42, 0, 0],
        rightFoot: [25, 0, 0],
      },
    };
    const display = motionActionContext.prepareDisplay(body);
    const { pose, bones: entered } = display(stance);
    function planted(side: AutoMovieHumanSide): IAutoMovieHumanLimbGoal {
      const ankle = entered[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
      return {
        point: ankle.worldPosition,
        rotation: ankle.worldRotation,
        bend: entered[AutoMovieEngineBoneIndex[`${side}LowerLeg`]]!.worldPosition,
        planted: true,
      };
    }
    const left: IAutoMovieHumanLimbGoal = planted("left");
    const right: IAutoMovieHumanLimbGoal = planted("right");
    const open: IAutoMovieMotionHumanPosture = {
      ...stance,
      joints: {},
      limbs: { leftLeg: left, rightLeg: right },
    };
    const end: number = 1;
    const plan = {
      end,
      events: [],
      contacts: [],
      legsStill: { start: 0, end },
      posture: (): IAutoMovieMotionHumanPosture => open,
    };
    const fits: NonNullable<ReturnType<typeof prepareHumanLimbSeeds>["value"]> =
      requireMotionValue(prepareHumanLimbSeeds({ ...plan, body, entry: pose }));
    assert.ok(fits.legs, "expected a reusable still-leg fit");
    for (const bone of [
      "leftUpperLeg",
      "leftLowerLeg",
      "leftFoot",
      "rightUpperLeg",
      "rightLowerLeg",
      "rightFoot",
    ] as const) {
      const slot: number = body.skeleton.bones.findIndex(
        (joint) => joint.bone === bone,
      );
      assert.equal(fits.legs.joints[slot]?.bone, bone, `kept body slot ${slot}`);
    }

    const base = prepareHumanPlan(plan);
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(standing, {
      phases: [{ name: "hold", length: end, fixed: true, event: false }],
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(standing, {
      phases,
      base: {
        ...base,
        tracks: base.tracks.map((track): IAutoMovieMotionHumanPreparedTrack =>
          track.type === "goals" ? { ...track, fits } : track,
        ),
      },
      parts: [],
    }));
    const replay = AutoMovieMotionHumanEvaluator.prepareSample(
      body,
      motion,
      true,
    );
    for (const time of [0.75, 0.25, 0.75]) {
      const shown: IAutoMovieResolvedBones = display(
        replay(time, []).posture,
      ).bones;
      for (const side of ["left", "right"] as const) {
        const foot: number = AutoMovieEngineBoneIndex[`${side}Foot`];
        const miss: number = AutoMovieEngineVector3.distance(
          shown[foot]!.worldPosition,
          entered[foot]!.worldPosition,
        );
        assert.ok(
          miss <= AutoMovieEngineFilmTolerance.SLIP,
          `${side} ankle missed its kept support by ${miss} m at ${time} s`,
        );
      }
    }
  });
});

describe("perform evaluator limb", () => {
  function closes(name: string, body: IAutoMovieMotionHumanBody): void {
    function rest(bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
      return body.rest[AutoMovieEngineBoneIndex[bone]]!;
    }
    const reach: number = body.measure.upperArm + body.measure.forearm;
    const shoulder: IAutoMovieVector3 = rest("rightUpperArm");
    const inputs: IAutoMovieMotionHumanPrepared["inputs"] = [
      { name: "tray", target: { type: "root", entity: "tray" } },
    ];
    const motion: IAutoMovieMotionHumanPrepared = {
      ...preparedMotion.of([
        {
          type: "root",
          start: 0,
          end: 1,
          position: preparedCurve.line(1, [0, 0, 0], [0, -0.12, 0.02]),
          rotation: preparedCurve.yaw(1, 0),
        },
        {
          type: "joint",
          bone: "chest",
          start: 0,
          end: 1,
          blend: "replace",
          angles: preparedCurve.line(1, [0, 0, 0], [20, 0, 0]),
        },
        planted(rest("leftFoot"), "leftLeg"),
        planted(rest("rightFoot"), "rightLeg"),
        {
          type: "limb",
          limb: "rightArm",
          start: 0,
          end: 1,
          input: "tray",
          source: 0,
          position: preparedCurve.held(0, 0, 0.02),
          rotation: preparedCurve.yaw(1, 0),
          swivel: preparedCurve.line(1, [0], [0.1]),
          twist: preparedCurve.line(1, [0], [0.3]),
        },
      ]),
      inputs,
    };
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    function bonesAt(
      posture: IAutoMovieMotionHumanPosture,
    ): IAutoMovieResolvedBones {
      return body.poseResolution.resolveMap(display(posture));
    }
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    function tray(seconds: number): IAutoMovieMotionFrameSample {
      return {
        transform: {
          position: {
            x: shoulder.x - reach * (0.35 + 0.1 * seconds),
            y: shoulder.y - 0.1 * seconds,
            z: shoulder.z + reach * 0.5,
          },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
        velocity: ZERO,
        angularVelocity: ZERO,
        acceleration: ZERO,
      };
    }
    for (let frame: number = 0; frame < 30; ++frame) {
      const seconds: number = frame / 30;
      const sample: IAutoMovieMotionFrameSample = tray(seconds);
      const posture: IAutoMovieMotionHumanPosture = read(seconds, [sample]);
      const bones: IAutoMovieResolvedBones = bonesAt(posture);
      const label: string = `${name} at ${seconds.toFixed(3)} s`;
      for (const foot of ["leftFoot", "rightFoot"] as const)
        near(
          `${label}: ${foot}`,
          bones[AutoMovieEngineBoneIndex[foot]]!.worldPosition,
          rest(foot),
        );
      const target: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        sample.transform.position,
        { x: 0, y: 0, z: 0.02 },
      );
      near(
        `${label}: wrist`,
        bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
        target,
      );
      for (const bone of Object.keys(posture.joints) as AutoMovieHumanoidBone[])
        assert.ok(past(body, bone, posture.joints[bone]!) <=
            AutoMovieEngineFilmTolerance.RANGE, `${label}: ${bone} in range`);
      const leg: IAutoMovieMotionHumanPosture =
        read(seconds, [sample], ["leftLeg"]);
      for (const bone of ["leftUpperLeg", "leftLowerLeg", "leftFoot"] as const)
        assert.ok(leg.joints[bone]!.every((angle: number, axis: number): boolean =>
            nclose(angle, posture.joints[bone]![axis]!),
          ), `${label}: ${bone} read alone`);
      for (const bone of [
        "rightUpperArm",
        "rightLowerArm",
        "rightHand",
      ] as const) {
        const restAngles: IAutoMovieJointPose = body.projection.values(
          bone,
          0,
          0,
          0,
        );
        const angles: readonly [number, number, number] = leg.joints[bone]!;
        assert.ok(nclose(angles[0], restAngles.flexion ?? 0) &&
            nclose(angles[1], restAngles.abduction ?? 0) &&
            nclose(angles[2], restAngles.twist ?? 0), `${label}: ${bone} stays at projected rest`);
      }
      assert.ok(AutoMovieEngineVector3.distance(
          bonesAt(leg)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
          target,
        ) > AutoMovieEngineFilmTolerance.REFINEMENT, `${label}: the unrequested wrist stays away from the target`);
    }

    // Half a metre below the floor, straight under the hip.
    const hip: IAutoMovieVector3 = rest("leftUpperLeg");
    const readLow = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      preparedMotion.of([planted({ ...hip, y: -0.5 }, "leftLeg")]),
    );
    const ankle: IAutoMovieVector3 =
      bonesAt(readLow(0, []))[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
    near(`${name}: out of reach, straight toward the target`, ankle, {
      ...hip,
      y: ankle.y,
    });

    const aim: IAutoMovieMotionFrameSample = tray(0.5);
    const head: IAutoMovieResolvedBone = bonesAt(
      AutoMovieMotionHumanEvaluator.prepareRead(body, {
        ...preparedMotion.of([
          {
            type: "aim",
            start: 0,
            end: 1,
            input: "tray",
            source: 0,
            chain: [
              { bone: "neck", weight: 0.5 },
              { bone: "head", weight: 1 },
            ],
            axis: { x: 0, y: 0, z: 1 },
          },
        ]),
        inputs,
      })(0.5, [aim]),
    )[AutoMovieEngineBoneIndex.head]!;
    assert.ok(AutoMovieEngineVector3.distance(
        AutoMovieEngineQuaternion.rotateVector(head.worldRotation, {
          x: 0,
          y: 0,
          z: 1,
        }),
        AutoMovieEngineVector3.normalize(
          AutoMovieEngineVector3.subtract(
            aim.transform.position,
            head.worldPosition,
          ),
        ),
      ) <=
        (AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180, `${name}: the head points at its input`);
  }

  const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  /** A leg's ankle held at a world place, its foot flat. */
  function planted(
    ankle: IAutoMovieVector3,
    limb: AutoMovieHumanLimb,
  ): IAutoMovieMotionHumanPreparedTrack {
    return {
      type: "limb",
      limb,
      start: 0,
      end: 1,
      position: preparedCurve.held(ankle.x, ankle.y, ankle.z),
      rotation: preparedCurve.yaw(1, 0),
      swivel: preparedCurve.held(0),
      twist: preparedCurve.held(0),
    };
  }

  /** How far a joint lies past the body's range, degrees. */
  function past(
    body: IAutoMovieMotionHumanBody,
    bone: AutoMovieHumanoidBone,
    angles: readonly [number, number, number],
  ): number {
    const kept: IAutoMovieJointPose = body.projection.values(bone, ...angles);
    return Math.max(
      Math.abs((kept.flexion ?? 0) - angles[0]),
      Math.abs((kept.abduction ?? 0) - angles[1]),
      Math.abs((kept.twist ?? 0) - angles[2]),
    );
  }

  /** Two points within the film's refinement of one another. */
  function near(
    title: string,
    actual: IAutoMovieVector3,
    expected: IAutoMovieVector3,
  ): void {
    const miss: number = AutoMovieEngineVector3.distance(actual, expected);
    assert.ok(miss <= AutoMovieEngineFilmTolerance.REFINEMENT, `${title} (${(miss * 1000).toFixed(3)} mm)`);
  }

  /**
   * `AutoMovieMotionHumanEvaluator.prepareRead` closes limbs on their frames and aims
   * chains.
   *
   * Scenarios, on an average man and a small woman:
   *
   * 1. Both ankles stay on fixed world places while the root lowers and the trunk
   *    leans, at every frame.
   * 2. A wrist stays on its place in a live input that moves, at every frame,
   *    whatever its swivel and twist.
   * 3. Every written joint lies in the body's range at every frame.
   * 4. A read of one leg preserves its full-read angles and leaves the arm at
   *    projected rest, with its wrist away from the live target.
   * 5. A target out of reach leaves the leg straight toward it.
   * 6. A head aimed at an input points at it.
   */
  test("`AutoMovieMotionHumanEvaluator.prepareRead` closes limbs on their frames and aims chains", async () => {
    for (const name of humanFixture.NAMES)
      closes(name, await humanFixtureBody(name));
  });
});
