import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanMovingSupport,
  AutoMovieMotionHumanPosture,
} from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

/**
 * Check transfer onto a moving deck and stance carried by it.
 *
 * Scenarios:
 *
 * 1. Either foot leads the transfer and both plants survive settling.
 * 2. Both soles track a translating and turning deck, with refusals for invalid entries.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The cases describe the contact handoff and the stance during a ride.
 * @evidence contracts/development/testing.md#behavioral-verification The public moving-support plans expose the contact windows and displayed soles.
 * @evidence contracts/development/testing.md#independent-expectations Authored step seconds and independently transformed deck marks fix the contact and sole expectations.
 */
describe("carrier moving support ride", () => {
  /**
   * Pin the support transfer's step order, terminal contacts and ride cut.
   *
   * Scenarios:
   * 1. Either foot leads onto a moving deck. The trailing contact begins at
   *    the decisive instant and both contacts continue through settlement.
   * 2. A zero-length lead step refuses on the landing-time axis.
   */
  async function checkTransfer(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    function frame(time: number): IAutoMovieRigidTransform {
      return {
        position: { x: 0, y: 0, z: 0.12 * time },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      };
    }
    const left: IAutoMovieVector3 = standing.entry.feet.left.ankle;
    const right: IAutoMovieVector3 = standing.entry.feet.right.ankle;
    const deck: IAutoMovieMotionHumanProp = {
      subject: "deck",
      frame: frame(0),
      motion: frame,
      points: {
        left: {
          point: { ...left, y: 0, z: left.z + 0.1 },
          normal: { x: 0, y: 1, z: 0 },
        },
        right: {
          point: { ...right, y: 0, z: right.z + 0.1 },
          normal: { x: 0, y: 1, z: 0 },
        },
      },
    };
    const params: AutoMovieMotionHumanMovingSupport.ITransfer = {
      onto: {
        left: { type: "site", entity: "deck", site: "left" },
        right: { type: "site", entity: "deck", site: "right" },
      },
      approach: 0.5,
      transfer: 0.5,
      settle: 0.5,
    };
    const context = motionActionContext(body, params, { props: [deck] });
    for (const lead of ["left", "right"] as const) {
      const motion: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanMovingSupport.supportTransfer({
          ...context,
          params: { ...params, lead },
        }));
      const trailing = lead === "left" ? "right" : "left";
      assert.deepEqual(motion.events.filter(({ name }) => name === "lead" || name === "boarded"), [
          { name: "lead", time: 0.5 },
          { name: "boarded", time: 1 },
        ], "the landings keep the authored cues");
      assert.deepEqual([
          motion.end,
          motion.decisive,
          motion.interrupts.rideMovingSupport?.[0]?.window.start,
        ], [1.5, "boarded", "boarded"], "the decisive landing opens the standing ride");
      assert.deepEqual(motion.contacts.flatMap(({ part, support, start, end }) =>
          support.kind === "prop" && support.subject === "deck"
            ? [[part, start * motion.end, end]]
            : [],
        ), [
          [`${lead}Foot`, 0.5, 1],
          [`${trailing}Foot`, 1, 1],
        ], "both incoming plants name the deck in landing order");
    }
    const declined: ReturnType<typeof AutoMovieMotionHumanMovingSupport.supportTransfer> = AutoMovieMotionHumanMovingSupport.supportTransfer({
      ...context,
      params: { ...params, approach: 0 },
    });
    assert.equal(declined.success, false, "zero time to the leading landing refuses");
    assert.equal(declined.value, null);
    assert.equal(declined.errors[0]?.axis, "time");
  }

  /**
   * Pins the carried stance on a translating and turning deck.
   *
   * Scenarios:
   * 1. The ride starts at action second zero and ends at 1.5 s, with both
   *    plants on the deck and the continuation cut open at the endpoint.
   * 2. Both displayed soles stay within 5 mm of their own deck marks at the
   *    boundaries and at interior seconds sampled out of order.
   * 3. A foot entering on ground or a different carrier refuses the ride.
   *    A held hand and a ride of zero seconds also refuse.
   */
  async function checkRide(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const offset: number = 2;
    const params: AutoMovieMotionHumanMovingSupport.IRide = {
      carrier: "deck",
      duration: 1.5,
      sway: 0,
    };
    const yaw: (degrees: number) => IAutoMovieRigidTransform["rotation"] =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
    function deck(film: number): IAutoMovieRigidTransform {
      const time: number = film - offset;
      return {
        position: { x: time * time, y: 0, z: 0 },
        rotation: yaw(30 * time),
      };
    }
    const supports: IAutoMovieMotionHumanEntryState["supports"] = [
      {
        part: "leftFoot",
        kind: "plant",
        support: { kind: "prop", subject: "deck" },
      },
      {
        part: "rightFoot",
        kind: "plant",
        support: { kind: "prop", subject: "deck" },
      },
    ];
    const context: IAutoMovieMotionHumanActionContext<
      AutoMovieMotionHumanMovingSupport.IRide
    > = motionActionContext(body, params, {
      offset,
      props: [{ subject: "deck", frame: deck(offset), points: {}, motion: deck }],
      supports,
    });
    const ride: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanMovingSupport.ride(context));
    assert.deepEqual([
        ride.end,
        ride.events.find(({ name }) => name === "riding")?.time,
        ride.events.find(({ name }) => name === "rideEnd")?.time,
        ride.decisive,
      ], [1.5, 0, 1.5, "riding"], "the act has an exact authored clock");
    assert.deepEqual(ride.contacts, supports.map((plant) => ({ ...plant, socket: "heel", start: 0, end: 1 })), "both plants stay on the deck");
    assert.deepEqual(ride.inputs.map(({ target }) => target), [{ type: "root", entity: "deck" }], "one deck frame drives the stance");
    assert.deepEqual(ride.interrupts.rideMovingSupport, [
        {
          window: { start: "rideEnd", end: 1 },
          entry: 0,
          kind: "inertialize",
          keep: ["stanceFoot"],
        },
      ], "the endpoint cuts to another carried stance");
    assert.deepEqual(ride.ends, {
      kind: "standing",
    }, "the ride ends standing");

    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, ride);
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const frameAt: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =
      AutoMovieMotionHumanFrame.prepareSample(context, ride.inputs[0]!);
    const soles: readonly ((pose: IAutoMoviePose) => IAutoMovieVector3)[] = [
      body.surfaces.sockets.soleLeft,
      body.surfaces.sockets.soleRight,
    ].map((sole: IAutoMovieHumanoidSurfaces.IFrame) => {
      const bones: ReturnType<typeof body.poseResolution.prepareBones> =
        body.poseResolution.prepareBones([sole.bone]);
      const locate: ReturnType<
        typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace
      > =
        AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(sole);
      const index: number = AutoMovieEngineBoneIndex[sole.bone];
      return (pose: IAutoMoviePose): IAutoMovieVector3 =>
        locate(bones.map(pose)[index]!).point;
    });
    const marks: readonly IAutoMovieVector3[] = soles.map((sole) =>
      sole(context.entry.pose),
    );
    const lastSample: number = 1.5 - 1e-6;
    for (const time of [0, lastSample, 1.15, 0.025, 0.48, 1.15]) {
      const pose: IAutoMoviePose = display(read(time, [requireMotionValue(frameAt(time))]));
      const world: (point: IAutoMovieVector3) => IAutoMovieVector3 =
        AutoMovieEngineRigidTransform.preparePoint(deck(offset + time));
      assert.ok(soles.every((sole, index) =>
          vclose(
            sole(pose),
            world(marks[index]!),
            AutoMovieEngineFilmTolerance.SLIP,
          ),
        ), `both soles retain their deck marks at ${time} s`);
    }

    for (const support of [
      { kind: "ground" },
      { kind: "prop", subject: "other" },
    ] as const) {
      const refusal: IAutoMovieMotionError = readMotionFinding(
        AutoMovieMotionHumanMovingSupport.ride({
            ...context,
            entry: {
              ...context.entry,
              supports: [supports[0]!, { ...supports[1]!, support }],
            },
          }),
      );
      assert.deepEqual([refusal.kind, refusal.axis], ["base", "carrier"], `the ${support.kind} mismatch refuses the ride`);
    }
    const occupied: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanMovingSupport.ride({
          ...context,
          entry: { ...context.entry, holds: { left: "bag" } },
        }),
    );
    assert.deepEqual([occupied.kind, occupied.axis], ["affordance", "hands"], "a held hand is refused");
    const zero: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanMovingSupport.ride({
          ...context,
          params: { ...params, duration: 0 },
        }),
    );
    assert.deepEqual([zero.kind, zero.axis], ["parameter", "duration"], "a zero duration is refused");
  }

  test("Check transfer onto a moving deck and stance carried by it", async () => {
    await checkTransfer();
    await checkRide();
  });
});
