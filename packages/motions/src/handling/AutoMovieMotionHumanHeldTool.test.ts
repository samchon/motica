import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanHeldTool,
} from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { HeldToolPlan } from "../internal/test/motions/handling/HeldToolPlan";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { testAffordance } from "../internal/test/motions/testAffordance";

describe("handling held tool work plan", () => {
  type IHeldEntry = HeldToolPlan.IHeldEntry;

  const {
    IDENTITY, ZERO, expectEvents, expectGrip, heldEntry, prepareToolPoint, sameTimes,
  } = HeldToolPlan;

  /** A drive on the clamp is keyed for the authored squeeze and return. */
  function expectDrive(
    motion: IAutoMovieMotionHumanPrepared,
    tool: string,
    expected: readonly number[],
  ): void {
    const drive: IAutoMovieMotionHumanPreparedDrive | undefined = motion.drives[0];
    assert.ok(motion.drives.length === 1 &&
        drive?.prop === tool &&
        drive.articulation === "slide" &&
        sameTimes(drive.travel.times, expected) &&
        nclose(motion.end, expected.at(-1)!, 1e-9), "the cycle drives only the clamp slider");
  }

  /**
   * The held clamp's slider follows the tool cycle and keeps its grip.
   *
   * Scenarios:
   * 1. An approach brings the clamp into place before the digit starts its
   *    drive. The squeeze, dwell and return share the drive's key times.
   * 2. The cycle can start in the entry pose and release at full travel with
   *    zero dwell. The same hand retains the clamp.
   * 3. The display keeps the working pose while the clamp is actuated.
   * 4. An instantaneous placement, zero squeeze, a site with no drive and a
   *    working pose beyond arm reach with no recourse each refuse.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Prepare both branches of the public clamp template and read the displayed holding hand.
   * @evidence contracts/development/testing.md#independent-expectations Verify the authored placement and drive clocks, expected retained position, zero-dwell boundary and refusal axes.
   * @evidence contracts/development/common.md#meaningful-documentation Covers clamp placement with a retained grip, digit drive stages and refusals.
   */
  test("The held clamp's slider follows the tool cycle and keeps its grip", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { posture, wrist }: IHeldEntry = heldEntry(body);
    const clamp: IAutoMovieMotionHumanProp = {
      subject: "clamp",
      frame: wrist,
      points: {},
      affordances: [
        testAffordance("slide", "slider", ZERO, IDENTITY, { travel: 0.003 }),
        testAffordance("pad", "button", { x: 0.04, y: 0, z: 0 }, IDENTITY, {
          rides: "slide",
        }),
        testAffordance("handle", "handle", ZERO),
      ],
    };
    const params: AutoMovieMotionHumanHeldTool.IWorkHeld = {
      tool: clamp.subject,
      side: "right",
      by: { digit: "index", site: "pad" },
      squeeze: 0.25,
      dwell: 0.125,
      release: 0.25,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHeldTool.IWorkHeld> =
      motionActionContext(body, params, {
        posture,
        props: [clamp],
        holds: { right: clamp.subject },
      });
    const pose: IAutoMovieRigidTransform = {
      position: { x: 0.008, y: 0, z: 0 },
      rotation: IDENTITY,
    };
    const position: AutoMovieMotionHumanHeldTool.IWorkPosition = {
      frame: { type: "world", transform: wrist },
      pose,
      seconds: 0.25,
      recourse: [],
      upright: "end",
    };
    const placed: typeof context = {
      ...context,
      params: { ...params, position },
    };
    const positioned: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanHeldTool.workHeld(placed));
    expectEvents(positioned, [
      ["squeeze", 0.25],
      ["actuated", 0.5],
      ["release", 0.625],
    ]);
    assert.deepStrictEqual(positioned.decisive, "actuated", "actuation is decisive");
    assert.ok(positioned.tracks.some(
        (track) =>
          track.type === "limb" &&
          track.limb === "rightArm" &&
          track.position.times.some((time: number) => nclose(time, 0.25, 1e-9)),
      ), "the move keys the holding arm at squeeze");
    assert.ok(positioned.tracks.some(
        (track) =>
          track.type === "joint" &&
          track.bone === "rightIndexProximal" &&
          nclose(track.start, 0.25, 1e-9) &&
          nclose(track.end, 0.875, 1e-9),
      ), "the index finger is keyed from squeeze through return");
    expectDrive(positioned, clamp.subject, [0.25, 0.5, 0.625, 0.875]);
    expectGrip(positioned, "workHeld", clamp.subject);
    const toolAt: (t: number) => IAutoMovieVector3 =
      prepareToolPoint(placed, positioned, wrist, clamp.frame.position);
    const working: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(wrist)(
      pose.position,
    );
    assert.ok([0.625, 0.25, 0.875].every((time: number): boolean =>
        vclose(toolAt(time), working, AutoMovieEngineFilmTolerance.REFINEMENT),
      ), "the clamp reaches and keeps the working pose through the return");

    const immediate: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanHeldTool.workHeld(
      {
        ...context,
        params: { ...params, dwell: 0 },
      },
    ));
    expectEvents(immediate, [
      ["squeeze", 0],
      ["actuated", 0.25],
      ["release", 0.25],
    ]);
    expectDrive(immediate, clamp.subject, [0, 0.25, 0.5]);
    expectGrip(immediate, "workHeld", clamp.subject);
    assert.ok(immediate.tracks.every((track) => track.type !== "limb"), "the entry-pose cycle needs no limb track");

    const instant: ReturnType<typeof AutoMovieMotionHumanHeldTool.workHeld> =
      AutoMovieMotionHumanHeldTool.workHeld({
        ...context,
        params: { ...params, position: { ...position, seconds: 0 } },
      });
    assert.equal(readMotionFinding(instant).axis, "position.seconds", "an instantaneous move to the working pose refuses");
    assert.equal(instant.value, null);
    assert.deepStrictEqual(readMotionFinding(
        AutoMovieMotionHumanHeldTool.workHeld({
          ...context,
          params: {
            ...params,
            position: {
              ...position,
              pose: { ...pose, position: { x: 2, y: 0, z: 0 } },
            },
          },
        }),
      ).kind, "reach", "an unreachable pose refuses with an empty recourse list");
    assert.deepStrictEqual(readMotionFinding(
        AutoMovieMotionHumanHeldTool.workHeld({
          ...context,
          params: { ...params, squeeze: 0 },
        }),
      ).axis, "at", "zero squeeze time refuses");
    assert.deepStrictEqual(readMotionFinding(
        AutoMovieMotionHumanHeldTool.workHeld({
          ...context,
          params: { ...params, by: { ...params.by, site: "handle" } },
        }),
      ).axis, "by.site", "a fixed handle cannot drive the slider");
  });
});

describe("handling held tool write plan", () => {
  type IHeldEntry = HeldToolPlan.IHeldEntry;

  const {
    IDENTITY, ZERO, expectEvents, expectGrip, heldEntry, prepareToolPoint, sameTimes,
  } = HeldToolPlan;

  /**
   * Writing joins pen-down and lift cues to one retained-grip trace.
   *
   * Scenarios:
   * 1. A two-segment mark has unequal segment lengths in time. The arm plan uses
   *    the same clock as the landing and lift cues and references the paper site.
   * 2. The hand keeps the pen across the self-cut at the end of the lift.
   * 3. The displayed nib follows the page points and replays after a backward read.
   * 4. A missing tip, a zero-duration segment and a lift on the page each refuse.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Prepare the public writing template and read its displayed hand at authored action seconds.
   * @evidence contracts/development/testing.md#independent-expectations Compare the displayed nib to literal page coordinates and check entry, lift, custody and adjacent refusals.
   * @evidence contracts/development/common.md#meaningful-documentation Covers the writing clock, displayed waypoints, retained grip and typed refusals.
   */
  test("Writing joins pen-down and lift cues to one retained-grip trace", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { posture, wrist }: IHeldEntry = heldEntry(body);
    const tip: IAutoMovieVector3 = { x: 0.025, y: -0.01, z: 0.01 };
    const pen: IAutoMovieMotionHumanProp = {
      subject: "pen",
      frame: { position: wrist.position, rotation: IDENTITY },
      points: { nib: { point: tip, normal: { x: 0, y: 1, z: 0 } } },
    };
    const nib: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(pen.frame)(tip);
    const paper: IAutoMovieMotionHumanProp = {
      subject: "paper",
      frame: { position: { ...nib, y: nib.y - 0.012 }, rotation: IDENTITY },
      points: {},
      affordances: [testAffordance("page", "surface", ZERO)],
    };
    const params: AutoMovieMotionHumanHeldTool.IWrite = {
      tool: pen.subject,
      tip: "nib",
      side: "right",
      surface: { type: "site", entity: paper.subject, site: "page" },
      ready: { x: 0, y: 0.012, z: 0 },
      first: { x: 0, z: 0 },
      segments: [
        { point: { x: 0.01, z: 0 }, seconds: 0.25 },
        { point: { x: 0.01, z: 0.015 }, seconds: 0.375 },
      ],
      lifted: { x: 0.01, y: 0.008, z: 0.015 },
      approach: 0.125,
      lift: 0.25,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHeldTool.IWrite> =
      motionActionContext(body, params, {
        posture,
        props: [pen, paper],
        holds: { right: pen.subject },
      });
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanHeldTool.write(context));
    expectEvents(motion, [
      ["strokeStart", 0.125],
      ["strokeEnd", 0.75],
    ]);
    assert.deepStrictEqual(motion.decisive, "strokeStart", "landing is decisive");
    const arm: IAutoMovieMotionHumanPreparedLimb | undefined = motion.tracks.find(
      (track): track is IAutoMovieMotionHumanPreparedLimb =>
        track.type === "limb" && track.limb === "rightArm",
    );
    assert.ok(arm !== undefined && sameTimes(arm.position.times, [0, 0.125, 0.375, 0.75, 1]), "the holding arm has keys at entry, contact, the interior vertex, release and lift");
    assert.deepStrictEqual(motion.inputs.map((input) => input.target), [params.surface], "the trace reads the named paper site");
    expectGrip(motion, "write", pen.subject);
    const toolAt: (t: number) => IAutoMovieVector3 =
      prepareToolPoint(context, motion, wrist, nib);
    const pagePoint: (point: IAutoMovieVector3) => IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(paper.frame);
    const interior: IAutoMovieVector3 = toolAt(0.375);
    for (const [time, x, y, z] of [
      [0.75, 0.01, 0, 0.015],
      [0, 0, 0.012, 0],
      [0.125, 0, 0, 0],
      [1, 0.01, 0.008, 0.015],
      [0.375, 0.01, 0, 0],
    ] as const) {
      assert.ok(vclose(
          toolAt(time),
          pagePoint({ x, y, z }),
          AutoMovieEngineFilmTolerance.REFINEMENT,
        ), `the nib occupies its authored paper point at ${time} s`);
    }
    assert.ok(vclose(toolAt(0.375), interior), "the interior vertex replays");

    assert.deepStrictEqual(readMotionFinding(
        AutoMovieMotionHumanHeldTool.write({
          ...context,
          params: { ...params, tip: "absent" },
        }),
      ).axis, "effector.site", "a tip the pen does not declare refuses");
    assert.deepStrictEqual(readMotionFinding(
        AutoMovieMotionHumanHeldTool.write({
          ...context,
          params: {
            ...params,
            segments: [
              { ...params.segments[0], seconds: 0 },
              params.segments[1]!,
            ],
          },
        }),
      ).axis, "ratios", "a zero-length time for a distinct pen segment refuses");
    assert.deepStrictEqual(readMotionFinding(
        AutoMovieMotionHumanHeldTool.write({
          ...context,
          params: { ...params, lifted: { ...params.lifted, y: 0 } },
        }),
      ).axis, "lifted.y", "a lift ending on the page refuses");
  });
});
