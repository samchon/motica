import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeWashingMachine } from "@automovie/archetypes";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanOperate,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAffordance,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
} from "../index";
import {
  prepareHumanHandMovingTarget,
} from "../internal/hand-kinematics/prepareHumanHandMovingTarget";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { assertDeepClose } from "../internal/test/motions/assertDeepClose";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { isHumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("affordance operate lean", () => {
  const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  const OUTWARD: IAutoMovieVector3 = { x: 0, y: 0, z: -1 };

  const ROUNDING: number = 32 * Number.EPSILON;

  function verifyRigid(
    body: IAutoMovieMotionHumanBody,
    posture: IAutoMovieMotionHumanPosture,
  ): void {
    const point: IAutoMovieVector3 = {
      x: body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!.x,
      y: body.measure.hipHeight + 0.27,
      z: 0.3,
    };
    const context = motionActionContext<IAutoMovieMotionHumanOperate.IParams>(
      body,
      {
        kind: {
          kind: "slider",
          at: { kind: "point", frame: "world", at: point },
          travel: 0.04,
        },
      },
      { posture, supports: [] },
    );
    const resolution: IAutoMovieMotionHumanBody["poseResolution"] = body.poseResolution;
    const prepareBones: typeof resolution.prepareBones = resolution.prepareBones;
    let shoulderReads: number = 0;
    resolution.prepareBones = (requested) => {
      const demand = prepareBones(requested);
      if (requested.length !== 1 || requested[0] !== "rightUpperArm") return demand;
      const map: typeof demand.map = demand.map;
      demand.map = (pose) => {
        ++shoulderReads;
        return map(pose);
      };
      return demand;
    };
    let motion: IAutoMovieMotionHumanPrepared;
    try {
      motion = requireMotionValue(AutoMovieMotionHumanAffordance.operate({
        ...context,
        prepareAim: (): ReturnType<IAutoMovieMotionHumanActionContext["prepareAim"]> => (): ReturnType<ReturnType<IAutoMovieMotionHumanActionContext["prepareAim"]>> => ({ success: true, value: ({ point, normal: OUTWARD }) }),
      }));
    } finally {
      resolution.prepareBones = prepareBones;
    }
    assert.ok(
      shoulderReads > 0,
      "the fixture observes shoulder FK during preparation",
    );
    shoulderReads = 0;

    const read: IAutoMovieMotionHumanActionPlan.Read = trunk(motion);
    const hip: IAutoMovieVector3 = body.rest[AutoMovieEngineBoneIndex.hips]!;
    const angle: number = (posture.pitch * Math.PI) / 180;
    const expected: IAutoMovieVector3 = {
      x: posture.root.x,
      y: posture.root.y + hip.y - (hip.y * Math.cos(angle) - hip.z * Math.sin(angle)),
      z: posture.root.z + hip.z - (hip.y * Math.sin(angle) + hip.z * Math.cos(angle)),
    };
    const start: number = second(motion, "strokeStart");
    const end: number = second(motion, "strokeEnd");
    const middle: number = (start + end) / 2;
    const first: IAutoMovieMotionHumanPosture = read(middle);
    assert.equal(first.pitch, posture.pitch);
    assert.ok(vclose(first.root, expected, ROUNDING));
    assert.ok(!vclose(first.root, posture.root, ROUNDING));
    for (const time of [motion.end, start, 0, end, middle])
      assert.deepEqual(read(time), first);
    assert.equal(
      shoulderReads,
      0,
      "the admitted affine stroke makes no reach probes",
    );

    point.z += 2 * (body.measure.upperArm + body.measure.forearm);
    assert.throws(
      () => read(0),
      (error) =>
        isHumanMotionAbort(error) &&
        error.kind === "reach" && error.axis === "target",
    );
  }

  function verifyAnimated(
    body: IAutoMovieMotionHumanBody,
    posture: IAutoMovieMotionHumanPosture,
  ): void {
    const offset: number = 4;
    const travel: number = 0.02;
    const base = motionActionContext(body, {}, { offset, posture, supports: [] });
    const shoulder: IAutoMovieVector3 = body.poseResolution
      .prepareBones(["rightUpperArm"])
      .map(base.entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const arm: number = body.measure.upperArm + body.measure.forearm;
    const wristOffset: IAutoMovieVector3 = prepareHumanHandMovingTarget(
      body,
      "right",
      { surface: "grip", shape: "relaxed", curl: 40 },
    ).wrist(
      posture,
      { point: ZERO, normal: { x: 0, y: 1, z: 0 } },
      { x: 1, y: 0, z: 0 },
    ).point;
    const position: IAutoMovieVector3 = {
      x: shoulder.x - wristOffset.x,
      y: shoulder.y - wristOffset.y,
      z: shoulder.z - wristOffset.z + 0.78 * arm,
    };
    const frame: IAutoMovieRigidTransform = {
      position,
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    const slider: IAutoMovieAffordance = {
      id: "slide",
      kind: "slider",
      extent: null,
      travel: 0.1,
      frame: {
        translation: ZERO,
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle(
          { x: 1, y: 0, z: 0 },
        )(-90),
        scale: { x: 1, y: 1, z: 1 },
      },
    };
    const prop: IAutoMovieMotionHumanProp = {
      subject: "moving",
      frame,
      points: {},
      affordances: [slider],
      articulate: (state) => ({
        affordances: [
          {
            ...slider,
            frame: {
              ...slider.frame,
              translation: { ...ZERO, z: state[slider.id] ?? 0 },
            },
          },
        ],
      }),
    };
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanOperate.IParams> =
      {
        ...base,
        params: {
          kind: {
            kind: "slider",
            at: { kind: "prop", subject: prop.subject, point: slider.id },
            travel,
          },
        },
        prepareAim: (): ReturnType<IAutoMovieMotionHumanActionContext["prepareAim"]> => (): ReturnType<ReturnType<IAutoMovieMotionHumanActionContext["prepareAim"]>> => ({ success: true, value: ({ point: position, normal: OUTWARD }) }),
        prop: () => ({ prop, frame: frameAt }),
      };
    const queried: number[] = [];
    let float: (t: number) => number = () => 0;
    function frameAt(t: number): IAutoMovieRigidTransform {
      queried.push(t);
      return { ...frame, position: { ...position, z: position.z + float(t) } };
    }

    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(
      AutoMovieMotionHumanAffordance.operate(context),
    );
    const read: IAutoMovieMotionHumanActionPlan.Read = trunk(motion);
    const ready: number = second(motion, "ready");
    const start: number = second(motion, "strokeStart");
    const end: number = second(motion, "strokeEnd");
    const relax: number = second(motion, "relax");
    const before: number = (ready + start) / 2;
    const middle: number = start + 0.31 * (end - start);
    const held: number = (end + relax) / 2;
    assert.ok(queried.includes(offset + start) && queried.includes(offset + end));
    assert.ok(
      queried.some((time) => nclose(time, offset + (start + end) / 2, ROUNDING)),
    );

    queried.length = 0;
    const over: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAffordance.operate({
        ...context,
        carrier: {
          name: "stand",
          posture: () => posture,
          frame: () => ({
            transform: { position: posture.root, rotation: frame.rotation },
            velocity: ZERO,
            angularVelocity: ZERO,
            acceleration: ZERO,
          }),
        },
      }));
    const overStart: number = offset + second(over, "strokeStart");
    const overEnd: number = offset + second(over, "strokeEnd");
    assert.ok(
      queried.some((time) => {
        const u: number = (time - overStart) / (overEnd - overStart);
        return (
          u > 0 &&
          u < 1 &&
          nclose(u ** 3 * (10 - 15 * u + 6 * u ** 2), 0.25, 1e-12)
        );
      }),
    );

    // Give the live placement a triangular outward excursion during the hold.
    // Its opening frame and all elbow preparation dates retain their geometry.
    float = (time) =>
      0.26 * arm * Math.max(0, 1 - Math.abs(time - (offset + held)) / (held - end));
    function sample(time: number, observed: number): IAutoMovieMotionHumanPosture {
      queried.length = 0;
      const value: IAutoMovieMotionHumanPosture = read(time);
      assertDeepClose(queried, [offset + observed]);
      return value;
    }
    const farther: IAutoMovieMotionHumanPosture = sample(held, held);
    assert.ok(farther.pitch > 0);
    assert.equal(sample(before, before).pitch, 0);
    assert.equal(sample(end, end).pitch, 0);
    assert.equal(sample(middle, middle).pitch, 0);
    assert.equal(sample(0, start).pitch, 0);
    assert.equal(sample(motion.end, end).pitch, 0);
    assert.deepEqual(sample(held, held), farther);
    assert.equal(motion.drives.length, 1);
    assert.equal(motion.drives[0]!.articulation, slider.id);

    // The held contact follows the displayed part. A motion beyond reach
    // during that hold must be located before the operation can drive it.
    float = (time: number): number =>
      3 * arm * Math.max(0, 1 - Math.abs(time - (offset + held)) / (held - end));
    const refused: ReturnType<typeof AutoMovieMotionHumanAffordance.operate> =
      AutoMovieMotionHumanAffordance.operate(context);
    assert.ok(!refused.success && refused.value === null);
    assert.equal(refused.errors[0]?.kind, "reach");
    assert.equal(refused.errors[0]?.location?.filmTime, offset + held);

    // At zero lean weight the wrist reads the last stroke endpoint.
    // Subsequent motion of the released slider cannot reject the stroke.
    float = (time: number): number => time === offset + motion.end ? 3 * arm : 0;
    const released: IAutoMovieMotionHumanPrepared = requireMotionValue(
      AutoMovieMotionHumanAffordance.operate(context),
    );
    assert.equal(released.drives.length, 1);
    assert.equal(trunk(released)(released.end).pitch, 0);
  }

  function trunk(
    motion: IAutoMovieMotionHumanPrepared,
  ): IAutoMovieMotionHumanActionPlan.Read {
    const track: IAutoMovieMotionHumanPreparedPosture | undefined =
      motion.tracks.find(
        (item): item is IAutoMovieMotionHumanPreparedPosture =>
          item.type === "posture",
      );
    assert.ok(track?.prepareRead);
    return track.prepareRead(["root", "trunk"]);
  }

  function second(motion: IAutoMovieMotionHumanPrepared, name: string): number {
    const event = motion.events.find((item) => item.name === name);
    assert.ok(event);
    return event.time;
  }

  /**
   * Read the lean through the public prepared operation.
   *
   * Scenarios:
   *
   * 1. A nearby rigid slider keeps its entry pitch and places the root from the
   *    unchanged hip pivot, including the zero-weight endpoints. After planning,
   *    trunk-only reads across the stroke make no shoulder reach observations.
   * 2. A moving articulated slider's held ratio stays at one while its world
   *    frame moves. The lean reads its actual film second and follows that
   *    motion. Elbow preparation and carrier admission retain their
   *    stroke-derived seconds.
   * 3. Far geometry can still refuse at the zero-weight opening read, under the
   *    original endpoint admission.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The cases name the timed reads, fixed geometry and unreachable endpoint.
   * @evidence contracts/development/testing.md#behavioral-verification The public affordance prepares its normal posture track from typed stationary and articulated slider inputs. The first case counts the track's actual shoulder FK demand.
   * @evidence contracts/development/testing.md#independent-expectations The zero-tip root follows a rotation about the hip. The carrier's quarter progress follows the minimum-jerk polynomial. A changing part frame changes the lean at constant final progress.
   */
  test("Read the lean through the public prepared operation", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry: IAutoMovieMotionHumanPosture = motionActionContext(
      body,
      {},
    ).entry.posture;
    const standing: IAutoMovieMotionHumanPosture = {
      ...entry,
      yaw: 0,
      pitch: 0,
      roll: 0,
      limbs: {},
    };
    verifyRigid(body, { ...standing, pitch: 8 });
    verifyAnimated(body, standing);
  });
});

describe("affordance operate washer stop", () => {
  /**
   * Close a washer door from its previously open articulation through playback.
   *
   * Scenarios:
   *
   * 1. A relative close on a later action clock returns the handle to its rest
   *    position, within the hinge's range before, at and after the final stop.
   * 2. An explicitly negative authored travel still refuses at the model.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the placed hinge, later stroke and strict lower travel bound.
   * @evidence contracts/development/testing.md#behavioral-verification Runs a public operation and reads the resulting film's articulation and posed handle.
   * @evidence contracts/development/testing.md#independent-expectations A 94-degree closing displacement cancels the held opening. A half-stroke minimum-jerk share reaches 47 degrees, and closing the hinge returns its handle to the model's rest frame.
   */
  test("Close a washer door from its previously open articulation through playback", async () => {
    const body = await humanFixtureBody("m-average");
    const washer = requireArchetypeFixture(AutoMovieArchetypeWashingMachine.create({}, 1));
    const placement: IAutoMovieVector3 = { x: 0, y: 0.914, z: 0.77 };
    const film = new AutoMovieMotionHumanPerformance({
      seed: "washer-stop",
      performers: [
        {
          subject: "resident",
          body,
          at: { x: 0.12, y: 0, z: -0.13 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [
        AutoMovieMotionHumanObject.prop(
          "washer",
          washer,
          { at: placement, yaw: 180, fixed: true },
          undefined,
          undefined,
          [{ articulation: "door", start: 0, duration: 0.1, travel: () => 94 }],
        ),
      ],
      composition: AutoMovieMotionHumanChain.subject("resident")
        .play({
          name: "stand",
          template: AutoMovieMotionHumanEveryday.stand,
          params: { hold: 0.3 },
        })
        .play({
          name: "operate",
          anchor: "close",
          template: AutoMovieMotionHumanAffordance.operate,
          params: {
            hand: "right",
            kind: {
              kind: "hinge",
              at: { kind: "prop", subject: "washer", point: "doorHandle" },
              swing: -94,
            },
          },
        }).node,
    });
    const start: number = requireMotionValue(film.time({ of: "close", event: "strokeStart" }));
    const end: number = requireMotionValue(film.time({ of: "close", event: "strokeEnd" }));
    const travel = film.state("washer");
    const handle: ReturnType<AutoMovieMotionHumanPerformance["site"]> = film.site("washer", "doorHandle");
    const midway = travel((start + end) / 2).door!;
    assert.ok(nclose(midway, 47, 1e-9), `midstroke door angle was ${midway}°`);
    const rest = washer.affordance("doorHandle").frame.translation;
    const closed: IAutoMovieVector3 = {
      x: placement.x - rest.x,
      y: placement.y + rest.y,
      z: placement.z - rest.z,
    };
    for (const second of [end - 1e-6, end, end + 0.06]) {
      const degrees = travel(second).door!;
      assert.ok(
        degrees >= 0 && nclose(degrees, 0, 1e-9),
        `closing door at ${second} s was ${degrees}°`,
      );
      assert.ok(
        vclose(requireMotionValue(handle(second)).position, closed, 1e-8),
        `door handle at ${second} s missed its rest site`,
      );
    }
    const refused = washer.articulate({ door: -0.25 });
    assert.equal(refused.success, false);
    assert.equal(refused.value, washer);
    assert.match(refused.errors[0]?.reason ?? "", /cannot travel -0\.25/);
  });
});
