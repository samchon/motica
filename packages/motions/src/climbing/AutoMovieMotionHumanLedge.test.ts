import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanLedge,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { prepareLedgeFixtureGrips } from "../internal/test/motions/prepareLedgeFixtureGrips";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("climbing ledge plan", (): void => {
  /** Check the event names and seconds against the authored scene clock. */
  function checkCues(
    motion: IAutoMovieMotionHumanPrepared,
    duration: number,
    expected: readonly (readonly [string, number])[],
  ): void {
    assert.ok(nclose(motion.end, duration), "action duration");
    const names: readonly string[] = expected.map(([name]): string => name);
    const cues: readonly IAutoMovieMotionEvent[] = motion.events.filter(
      ({ name }: IAutoMovieMotionEvent): boolean => names.includes(name),
    );
    assert.deepStrictEqual(cues.map(({ name }: IAutoMovieMotionEvent): string => name), names, "ordered action cues");
    for (const [index, [name, second]] of expected.entries())
      assert.ok(nclose(cues[index]!.time, second), `${name} at ${second} s`);
  }

  /** Check each of the declared support windows in action seconds. */
  function checkContacts(
    motion: IAutoMovieMotionHumanPrepared,
    windows: readonly IWindow[],
  ): void {
    assert.deepStrictEqual(motion.contacts.length, windows.length, "number of bearing windows");
    for (const { part, kind, from, to } of windows)
      assert.ok(motion.contacts.some(
          (contact: IAutoMovieMotionHumanPreparedContact): boolean =>
            contact.part === part &&
            (kind === undefined || contact.kind === kind) &&
            nclose(contact.start * motion.end, from) &&
            nclose(contact.end * motion.end, to),
        ), `${part} bears from ${from} to ${to} s`);
  }

  /** Read the shot at the same seconds in forward and reverse order. */
  function checkReads(
    body: IAutoMovieMotionHumanBody,
    motion: IAutoMovieMotionHumanPrepared,
  ): void {
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const early: IAutoMovieMotionHumanPosture = read(0.25, []);
    const late: IAutoMovieMotionHumanPosture = read(0.625, []);
    assert.ok(vclose(read(0.625, []).root, late.root), "late root replays");
    assert.ok(vclose(read(0.25, []).root, early.root), "early root replays");
  }

  /** A fixed horizontal contact frame for the ledge fixture. */
  function frame(
    x: number,
    y: number,
    z: number,
  ): IAutoMovieMotionFrameTargetWorld {
    return {
      type: "world",
      transform: {
        position: { x, y, z },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    };
  }

  interface IWindow {
    part: IAutoMovieMotionHumanPreparedContact["part"];
    kind?: IAutoMovieMotionHumanPreparedContact["kind"];
    from: number;
    to: number;
  }

  interface IAscentRow {
    plan(
      context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLedge.IAscent>,
    ): ReturnType<typeof AutoMovieMotionHumanLedge.mantle>;
    end: "crouched" | "standing";
    lead: AutoMovieHumanSide;
    finishPose: IAutoMovieMotionHumanExerciseKey.IKey;
  }

  const PRESS: IAutoMovieMotionHumanExerciseKey.IKey = {
    pitch: 30,
    roll: 0,
    yaw: 0,
    lift: 0,
    joints: {
      leftUpperArm: [10, 15, 0],
      rightUpperArm: [10, 15, 0],
      leftLowerArm: [35, 0, 0],
      rightLowerArm: [35, 0, 0],
    },
  };

  const CROUCH: IAutoMovieMotionHumanExerciseKey.IKey = {
    ...PRESS,
    joints: {
      ...PRESS.joints,
      leftUpperLeg: [90, 8, 0],
      rightUpperLeg: [90, 8, 0],
      leftLowerLeg: [100, 0, 0],
      rightLowerLeg: [100, 0, 0],
    },
  };

  const ASCENTS: readonly IAscentRow[] = [
    {
      plan: AutoMovieMotionHumanLedge.mantle,
      end: "crouched",
      lead: "left",
      finishPose: CROUCH,
    },
    {
      plan: AutoMovieMotionHumanLedge.climbUp,
      end: "standing",
      lead: "right",
      finishPose: { pitch: 0, roll: 0, yaw: 0, lift: 0, joints: {} },
    },
  ];

  /**
   * Pin the ledge templates' support transfers and outcomes at the public entry.
   *
   * Scenarios:
   *
   * 1. The hang keeps both grips for 0.5 s and admits a mantle from the hold.
   * 2. Each lead side transfers the grips in the authored order and keeps one
   *    hand on the rim during each reach. Its cuts open when both hands arrive.
   * 3. The mantle and climb-up plant both feet before either hand releases.
   *    They finish crouched and standing respectively.
   * 4. The same seed replays the cues, and posture reads in reverse order
   *    preserve the result of forward reads.
   * 5. A standing entry and a zero-length hang refuse on their public axes.
   * 6. A drop from the ledge releases both grips, descends, and lands on both
   *    feet. A zero hold releases at entry and a standing entry refuses.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the ledge hold, each transfer and finish, and the descent's cue, contact, displayed and refusal witnesses.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public ledge templates with a fixed rim and a stored performer, then reads their cues, contact windows and prepared posture.
   * @evidence contracts/development/testing.md#independent-expectations Authored phase lengths fix the grip transfers. The drop's 0.25 s hold and 0.5 s descent give 0.71 s touchdown, leaving 0.04 s on both feet at the authored floor mark.
   */
  test("Pin the ledge templates' support transfers and outcomes at the public entry", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const initial: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const placed: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        base: { kind: "hanging" },
        supports: [
          {
            part: "leftHand",
            kind: "grip",
            support: { kind: "ground", height: 1.9 },
          },
          {
            part: "rightHand",
            kind: "grip",
            support: { kind: "ground", height: 1.9 },
          },
        ],
        posture: {
          ...initial.entry.posture,
          root: { x: 0, y: 0.1, z: 0 },
          joints: {
            leftUpperArm: [155, 5, 0],
            rightUpperArm: [155, 5, 0],
            leftLowerArm: [35, 0, 0],
            rightLowerArm: [35, 0, 0],
          },
          limbs: {},
        },
        seed: "ledge-plan",
      },
    );
    const hanging: IAutoMovieMotionHumanActionContext = {
      ...placed,
      entry: {
        ...placed.entry,
        feet: {
          left: { ...placed.entry.feet.left, planted: false },
          right: { ...placed.entry.feet.right, planted: false },
        },
      },
    };
    const rim: ReturnType<typeof prepareLedgeFixtureGrips> =
      prepareLedgeFixtureGrips(body, hanging.entry.pose);
    const grips: AutoMovieMotionHumanLedge.ITargets = rim();
    const hold: AutoMovieMotionHumanLedge.IHang = { grips, hold: 0.5 };
    const hang: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanLedge.hang({
      ...hanging,
      params: hold,
    }));
    assert.deepStrictEqual(hang.ends?.kind, "hanging", "hanging base");
    assert.deepStrictEqual(hang.decisive, "hanging", "hanging cue");
    checkCues(hang, 0.5, [["hanging", 0]]);
    checkContacts(hang, [
      { part: "leftHand", kind: "grip", from: 0, to: 0.5 },
      { part: "rightHand", kind: "grip", from: 0, to: 0.5 },
    ]);
    assert.deepStrictEqual(hang.interrupts.mantle?.[0]?.window, { start: "hanging", end: 1 }, "mantle cut from a full hang");

    assert.deepStrictEqual(hang.interrupts.dropDown?.[0]?.window, {
        start: "hanging",
        end: 1,
      }, "drop cut from a full hang");

    for (const lead of ["left", "right"] as const) {
      const forward: boolean = lead === "left";
      const next: AutoMovieMotionHumanLedge.ITargets = rim(forward ? 0.12 : -0.12);
      const context: IAutoMovieMotionHumanActionContext<
        AutoMovieMotionHumanLedge.IShimmy
      > = {
        ...hanging,
        params: {
          grips,
          next,
          lead,
          shift: 0.125,
          leadReach: 0.25,
          transfer: 0.125,
          followReach: 0.25,
          hold: 0.25,
        },
      };
      const shimmy: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanLedge.shimmy(context));
      const leadingHand: IAutoMovieMotionHumanPreparedContact["part"] =
        forward ? "leftHand" : "rightHand";
      const followingHand: IAutoMovieMotionHumanPreparedContact["part"] =
        forward ? "rightHand" : "leftHand";
      const cues: readonly (readonly [string, number])[] = [
        ["leadRelease", 0.125],
        ["leadGrip", 0.375],
        ["followRelease", 0.5],
        ["arrived", 0.75],
      ];
      checkCues(shimmy, 1, cues);
      checkCues(requireMotionValue(AutoMovieMotionHumanLedge.shimmy(context)), 1, cues);
      checkContacts(shimmy, [
        { part: leadingHand, kind: "grip", from: 0, to: 0.125 },
        { part: followingHand, kind: "grip", from: 0, to: 0.5 },
        { part: leadingHand, kind: "grip", from: 0.375, to: 1 },
        { part: followingHand, kind: "grip", from: 0.75, to: 1 },
      ]);
      assert.deepStrictEqual(shimmy.ends?.kind, "hanging", `${lead} shimmy finishes hanging`);
      assert.deepStrictEqual(shimmy.decisive, "arrived", `${lead} shimmy decisive cue`);
      assert.deepStrictEqual(shimmy.interrupts.climbUp?.[0], {
          kind: "inertialize",
          entry: 0,
          window: { start: "arrived", end: 1 },
        }, `${lead} climb-up cut`);
      assert.deepStrictEqual(shimmy.interrupts.dropDown?.[0]?.window, { start: "arrived", end: 1 }, `${lead} drop cut opens after the second grip takes`);
      checkReads(body, shimmy);
    }

    const feet: AutoMovieMotionHumanLedge.ITargets = {
      left: frame(0.14, 1.9, 0.34),
      right: frame(-0.14, 1.9, 0.34),
    };
    for (const { plan, end, lead, finishPose } of ASCENTS) {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(plan({
        ...hanging,
        params: {
          grips,
          feet,
          lead,
          pull: 0.5,
          step: 0.25,
          follow: 0.25,
          transfer: 0.25,
          settle: 0.25,
          pressPose: PRESS,
          stepPose: CROUCH,
          transferPose: CROUCH,
          finishPose,
        },
      }));
      checkCues(motion, 1.5, [
        ["pressed", 0.5],
        ["leadFootDown", 0.75],
        ["bothFeetDown", 1],
        ["handsFree", 1.25],
      ]);
      const [leadingFoot, followingFoot] =
        lead === "left"
          ? (["leftFoot", "rightFoot"] as const)
          : (["rightFoot", "leftFoot"] as const);
      checkContacts(motion, [
        { part: "leftHand", kind: "grip", from: 0, to: 1.25 },
        { part: "rightHand", kind: "grip", from: 0, to: 1.25 },
        { part: leadingFoot, from: 0.75, to: 1.5 },
        { part: followingFoot, from: 1, to: 1.5 },
      ]);
      assert.deepStrictEqual(motion.ends?.kind, end, `${end} ascent ending base`);
      assert.deepStrictEqual(motion.decisive, "bothFeetDown", `${end} ascent decisive cue`);
    }

    const height: number = initial.entry.posture.root.y;
    const drop = (holdSeconds: number): IAutoMovieMotionHumanPrepared =>
      requireMotionValue(AutoMovieMotionHumanLedge.dropDown({
        ...hanging,
        params: { holdSeconds, dropSeconds: 0.5, landingRootHeight: height },
      }));
    const descent: IAutoMovieMotionHumanPrepared = drop(0.25);
    checkCues(descent, 0.75, [
      ["release", 0.25],
      ["land", 0.71],
      ["arrive", 0.75],
    ]);
    assert.deepStrictEqual(descent.decisive, "release", "ledge drop decisive cue");
    assert.deepStrictEqual(descent.ends?.kind, "standing", "ledge drop ends standing");
    checkContacts(descent, [
      { part: "leftHand", kind: "grip", from: 0, to: 0.25 },
      { part: "rightHand", kind: "grip", from: 0, to: 0.25 },
      { part: "leftFoot", kind: "plant", from: 0.71, to: 0.75 },
      { part: "rightFoot", kind: "plant", from: 0.71, to: 0.75 },
    ]);
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, descent);
    const landing: IAutoMovieMotionHumanPosture = read(
      0.73,
      [],
      undefined,
      hanging.entry.posture,
    );
    const held: IAutoMovieMotionHumanPosture = read(
      0.1,
      [],
      undefined,
      hanging.entry.posture,
    );
    assert.ok(vclose(held.root, hanging.entry.posture.root) &&
        vclose(landing.root, { ...hanging.entry.posture.root, y: height }) &&
        vclose(read(0.73, [], undefined, hanging.entry.posture).root, landing.root), "the root holds the ledge height, then holds the floor mark");
    const immediate: IAutoMovieMotionHumanPrepared = drop(0);
    checkCues(immediate, 0.5, [
      ["release", 0],
      ["land", 0.46],
      ["arrive", 0.5],
    ]);
    checkContacts(immediate, [
      { part: "leftFoot", kind: "plant", from: 0.46, to: 0.5 },
      { part: "rightFoot", kind: "plant", from: 0.46, to: 0.5 },
    ]);
    const standingDrop: ReturnType<typeof AutoMovieMotionHumanLedge.dropDown> = AutoMovieMotionHumanLedge.dropDown({
      ...initial,
      params: { holdSeconds: 0, dropSeconds: 0.5, landingRootHeight: height },
    });
    assert.ok(!standingDrop.success);
    assert.equal(standingDrop.value, null);
    assert.equal(standingDrop.errors.length, 1);
    const entry: IAutoMovieMotionError = standingDrop.errors[0]!;
    assert.deepStrictEqual([entry.kind, entry.path, entry.value], ["base", "base", "standing"], "a standing entry refuses the drop");

    for (const { context, kind, axis } of [
      { context: { ...initial, params: hold }, kind: "base", axis: "base" },
      {
        context: { ...hanging, params: { ...hold, hold: 0 } },
        kind: "parameter",
        axis: "phases",
      },
    ] as const) {
      const refusal: ReturnType<typeof AutoMovieMotionHumanLedge.hang> = AutoMovieMotionHumanLedge.hang(context);
      assert.ok(!refusal.success);
      assert.equal(refusal.value, null);
      assert.equal(refusal.errors.length, 1);
      const finding: IAutoMovieMotionError = refusal.errors[0]!;
      assert.deepStrictEqual([finding.kind, finding.path], [kind, axis], `refusal on ${axis}`);
    }
  });
});
