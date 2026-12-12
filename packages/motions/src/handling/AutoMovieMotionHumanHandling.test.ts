import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeBox,
  AutoMovieArchetypeDie,
  AutoMovieArchetypeSphericalBall,
  AutoMovieArchetypeTable,
  AutoMovieArchetypeUprightPiano,
} from "@automovie/archetypes";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieComposition,
  IAutoMovieHumanLimbGoal,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPickUp,
  IAutoMovieMotionHumanPlay,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedCuts,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanSelectiveSetDown,
  IAutoMoviePhysicalShape,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanFoot,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanSelectiveSetDown,
} from "../index";
import { motionHumanChannel } from "../internal/action-channels/motionHumanChannel";
import { humanMotionDrives } from "../internal/held-stroke/humanMotionDrives";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { testAffordance } from "../internal/test/motions/testAffordance";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { FamilyCaseKit } from "../executable/cases/FamilyCaseKit";
import {
  HUMAN_ARM_TRAJECTORY_TOLERANCE,
} from "../internal/body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import {
  prepareFrame as humanHandPrepareFrame,
} from "../internal/hand-placement/human-hand/prepareFrame";
import { pickUpBottle } from "../internal/test/motions/authoring/pickUpBottle";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";

/**
 * The harp row stages an open-string passage on the author's score clock.
 *
 * Scenarios:
 * 1. Two MIDI pitches are plucked by their specified hands at unequal offsets.
 * 2. Each published touch meets its differently placed string. The displayed
 *    first pluck replays after a later read. Neither hand takes custody.
 * 3. A neighboring pitch with no string refuses.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Prepare a two-note score through the public harp row and display its pose with the public evaluator.
 * @evidence contracts/development/testing.md#independent-expectations Check literal freestanding material sites, score offsets, decisive event, custody, replay and adjacent missing-string refusal.
 * @evidence contracts/development/common.md#meaningful-documentation Names the score timing, two hand assignments, displayed contacts, replay and missing-string refusal.
 */
describe("handling harp plan", () => {
  test("The harp row stages an open-string passage on the author's score clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const keys = [
      {
        name: "note1",
        time: 0.25,
        site: "string69",
        side: "right",
        point: { x: -0.24, y: 1.02, z: 0.34 },
      },
      {
        name: "note2",
        time: 0.625,
        site: "string72",
        side: "left",
        point: { x: 0.24, y: 1.02, z: 0.34 },
      },
    ] as const;
    const harp: IAutoMovieMotionHumanProp = {
      subject: "harp",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      affordances: keys.map(({ site, point }) =>
        testAffordance(site, "bar", point),
      ),
      fixed: true,
    };
    const params: AutoMovieMotionHumanHandling.IHarp = {
      prop: harp.subject,
      notes: [
        {
          pitch: 69,
          time: 0.25,
          duration: 0.25,
          side: "right",
          digit: "indexTip",
        },
        {
          pitch: 72,
          time: 0.625,
          duration: 0.25,
          side: "left",
          digit: "indexTip",
        },
      ],
      duration: 3,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHandling.IHarp> =
      motionActionContext(body, params, {
        posture: {
          root: { x: 0, y: 0, z: 0 },
          yaw: 0,
          pitch: 0,
          roll: 0,
          limbs: {},
          joints: {
            rightUpperArm: [35, 22, 0],
            rightLowerArm: [75, 0, 0],
            leftUpperArm: [35, 22, 0],
            leftLowerArm: [75, 0, 0],
          },
        },
        props: [harp],
        offset: 7,
      });
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanHandling.harp(
      context,
    ));
    const play: number = motion.events.find(({ name }) => name === "play")!.time;
    assert.deepEqual(motion.decisive, "note1", "first pluck is decisive");
    assert.ok(nclose(motion.end, 3, 1e-9), "the fixed action lasts 3 s");
    assert.deepEqual(motion.holds, [], "no hand takes instrument custody");
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const inputs: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] = motion.inputs.map(
      ({ target }: IAutoMovieMotionHumanPrepared["inputs"][number]): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> => AutoMovieMotionHumanFrame.prepareSample(context, { target }),
    );
    const right: ReturnType<typeof AutoMovieMotionHumanHandFrame.prepareOfPose> =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "indexTip");
    const left: ReturnType<typeof AutoMovieMotionHumanHandFrame.prepareOfPose> =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "left", "indexTip");
    for (const { name, time, site, point, side } of [keys[0], keys[1], keys[0]]) {
      const t: number = play + time;
      assert.ok(nclose(
          motion.events.find((event) => event.name === name)?.time ?? -1,
          t,
          1e-9,
        ), `${name} keeps its score onset`);
      assert.ok(motion.contacts.some(({ start, end, part, support }) =>
          part === `${side}Hand` && support.kind === "prop" &&
          support.subject === harp.subject && support.point === site &&
          nclose(start * motion.end, t, 1e-9) && nclose(end * motion.end, t, 1e-9),
        ), `${name} publishes an instantaneous material contact`);
      const pose: IAutoMoviePose = display(
        read(
          t,
          inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(t))),
        ),
      );
      assert.ok(AutoMovieEngineVector3.distance((side === "left" ? left : right)(pose).point, point) <=
        AutoMovieEngineFilmTolerance.SITE, `${name} displays at its string`);
    }
    const absent: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanHandling.harp({
        ...context,
        params: { ...params, notes: [{ ...params.notes[0]!, pitch: 68 }] },
      }),
    );
    assert.deepEqual([absent.kind, absent.axis], ["affordance", "instrument.prop"], "missing intermediate string");
  });
});

/**
 * Pin the prepared string and keyboard performance.
 *
 * Scenarios:
 * 1. A seated player sounds a delayed MIDI note and works the staged damper.
 * 2. The key hold and the pedal rocker keep their own material contacts and
 *    drives on one action clock. The fixed end leaves the two drives released.
 * 3. A stopped note keeps the assigned digit. Open plucks and strums use the
 *    opposite hand. A parked hand may keep holding a separate prop.
 * 4. Playing with an occupied hand or a held instrument refuses.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Prepare the public handling template on the instrument hand fixture and the stock hinged pedal fixture.
 * @evidence contracts/development/testing.md#independent-expectations Check authored note and pedal times, material contact identities and windows, both drive endpoints, and refusal kinds and axes.
 * @evidence contracts/development/common.md#meaningful-documentation Covers fixed score timing, pedal timing, fretted and open-string assignments, and instrument and hand custody.
 */
describe("handling instrument performance plan", () => {
  const EPSILON: number = 1e-9;

  const KEY_TRAVEL: number = 0.004;

  const REST: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    limbs: {},
    joints: {
      leftUpperArm: [35, 22, 0],
      leftLowerArm: [75, 0, 0],
      rightUpperArm: [35, 22, 0],
      rightLowerArm: [75, 0, 0],
    },
  };

  const RIGHT_KEY: IAutoMovieVector3 = { x: -0.24, y: 1.02, z: 0.34 };

  /** Compose a MIDI-labelled test key and the stock hinged damper fixture. */
  function verifyKeyboardAndPedal(body: IAutoMovieMotionHumanBody): void {
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const seat: IAutoMovieMotionHumanSeated.ISeat = {
      at: {
        x: 0,
        y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
        z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
      },
      yaw: 0,
      depth: 0.45,
    };
    const seating = requireMotionValue(AutoMovieMotionHumanBase.prepareSeating(standing, { seat }));
    const atSeat: IAutoMovieMotionHumanPosture = seating.read(
      seating.times.seated,
    );
    const options: motionActionContext.IOptions = {
      posture: { ...atSeat, joints: { ...atSeat.joints, ...REST.joints } },
      base: { kind: "seated", seat },
      supports: [
        ...standing.entry.supports,
        {
          part: "seat",
          kind: "seat",
          support: { kind: "ground", height: seat.at.y },
        },
      ],
      offset: 7,
    };
    const seated = motionActionContext(body, {}, options);
    const [, ball] = AutoMovieMotionHumanFoot.prepareSockets(seated, { side: "right" })();
    const piano = requireArchetypeFixture(AutoMovieArchetypeUprightPiano.create());
    const plate: IAutoMovieAffordance = piano.affordances.find(
      ({ id }) => id === "damperPedal",
    )!;
    const hinge: IAutoMovieAffordance = piano.affordances.find(
      ({ id }) => id === "damperPedalHinge",
    )!;
    const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
      180,
    );
    const pedal: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "damper",
      piano,
      {
        fixed: true,
        position: AutoMovieEngineVector3.subtract(
          ball!.point,
          AutoMovieEngineQuaternion.rotateVector(turn, plate.frame.translation),
        ),
        rotation: turn,
      },
    );
    // Keep the hand fixture at the same root-local location in the seated pose.
    const keyboard: IAutoMovieMotionHumanProp = fixedInstrument("keyboard", [
      testAffordance(
        "key60",
        "button",
        AutoMovieEngineVector3.add(atSeat.root, RIGHT_KEY),
        undefined,
        { travel: KEY_TRAVEL },
      ),
    ]);
    const params: IAutoMovieMotionHumanPlay = {
      instrument: { type: "keys", prop: keyboard.subject, travel: KEY_TRAVEL },
      notes: [
        { pitch: 60, time: 0.25, duration: 0.5, side: "right", digit: "indexTip" },
      ],
      duration: 4,
      pedal: {
        side: "right",
        target: { type: "site", entity: pedal.subject, site: plate.id },
        articulation: "damperPedalHinge",
        presses: [
          { start: 0.5, end: 1.75, share: 0.5 },
          { start: 2.25, end: 2.75, share: 0.25 },
        ],
      },
    };
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanHandling.play(
      motionActionContext(body, params, { ...options, props: [keyboard, pedal] }),
    ));
    const onset: number = eventTime(plan, "play") + 0.25;
    const release: number = onset + 0.5;
    assert.deepEqual(plan.decisive, "note1", "the first note is decisive");
    assert.ok(nclose(eventTime(plan, "note1"), onset, EPSILON) &&
      nclose(eventTime(plan, "down1"), 0.5, EPSILON) &&
      nclose(eventTime(plan, "up1"), 1.75, EPSILON) &&
      nclose(eventTime(plan, "down2"), 2.25, EPSILON) &&
      nclose(eventTime(plan, "up2"), 2.75, EPSILON) &&
      nclose(plan.end, 4, EPSILON), "notes run from play and pedal holds run from action zero");
    const key: IAutoMovieMotionHumanPreparedContact | undefined = material(
      plan,
      "keyboard",
      "key60",
    );
    const ballContact: IAutoMovieMotionHumanPreparedContact | undefined = material(
      plan,
      "damper",
      "damperPedal",
    );
    assert.ok(key?.part === "rightHand" && key.region === "indexTipRight" &&
      nclose(key.start * plan.end, onset, EPSILON) && nclose(key.end * plan.end, release, EPSILON), "the same digit stays on the key for the entire note");
    assert.ok(ballContact?.part === "rightFoot" && ballContact.socket === "ball" &&
      nclose(ballContact.start, 0, EPSILON) && nclose(ballContact.end, 1, EPSILON), "the forefoot keeps one plate contact through both presses");
    const keyDrive: IAutoMovieMotionHumanPreparedDrive | undefined = plan.drives.find(
      ({ prop, articulation }): boolean => prop === "keyboard" && articulation === "key60",
    );
    const damperDrive: IAutoMovieMotionHumanPreparedDrive | undefined = plan.drives.find(
      ({ prop, articulation }): boolean => prop === "damper" && articulation === "damperPedalHinge",
    );
    assert.ok(plan.drives.length === 2 && keyDrive !== undefined && damperDrive !== undefined &&
      travelAt(keyDrive.travel, onset, KEY_TRAVEL) &&
      travelAt(keyDrive.travel, release, KEY_TRAVEL) &&
      travelAt(damperDrive.travel, 0.5, 0.5 * hinge.travel!) &&
      travelAt(damperDrive.travel, 1.75, 0.5 * hinge.travel!) &&
      travelAt(damperDrive.travel, 2.25, 0.25 * hinge.travel!) &&
      travelAt(damperDrive.travel, 2.75, 0.25 * hinge.travel!) &&
      (keyDrive.travel.times.at(-1) ?? 0) > release &&
      released(keyDrive.travel) && released(damperDrive.travel) &&
      nclose(damperDrive.travel.times.at(-1) ?? 0, 4, EPSILON), "drives follow the authored holds and release within the action");
    assert.deepEqual(plan.holds, [], "the performance takes custody of neither fixture");
  }

  /** Reuse the instrument hand fixture's known fret and open-string targets. */
  function verifyFretted(body: IAutoMovieMotionHumanBody): void {
    const length: number = 0.64;
    const fromNut: number = length * ((1 - 2 ** (-1 / 12)) + (1 - 2 ** (-2 / 12))) / 2;
    const guitar: IAutoMovieMotionHumanProp = fixedInstrument("guitar", [
      testAffordance(
        "stopped",
        "bar",
        { ...RIGHT_KEY, x: RIGHT_KEY.x + length / 2 - fromNut },
        undefined,
        { length },
      ),
      testAffordance(
        "open",
        "bar",
        { ...RIGHT_KEY, x: -RIGHT_KEY.x - length / 4 },
        undefined,
        { length },
      ),
    ]);
    const params: IAutoMovieMotionHumanPlay = {
      instrument: {
        type: "fretted",
        prop: guitar.subject,
        stop: "right",
        frets: 12,
        strings: [{ site: "stopped", pitch: 40 }],
        sound: "none",
      },
      notes: [
        {
          pitch: 42,
          time: 0.125,
          duration: 0.5,
          side: "right",
          digit: "indexTip",
        },
      ],
    };
    const options: motionActionContext.IOptions = {
      posture: REST,
      props: [guitar],
    };
    const stopped: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanHandling.play(
      motionActionContext(body, params, { ...options, holds: { left: "pick" } }),
    ));
    const note: number = eventTime(stopped, "note1");
    const finger: IAutoMovieMotionHumanPreparedContact | undefined = material(
      stopped,
      "guitar",
      "stopped",
    );
    assert.ok(nclose(note - eventTime(stopped, "play"), 0.125, EPSILON) &&
      finger?.part === "rightHand" && finger.region === "indexTipRight" &&
      nclose(finger.start * stopped.end, note, EPSILON) &&
      nclose(finger.end * stopped.end, note + 0.5, EPSILON) &&
      stopped.contacts.every(({ part }): boolean => part !== "leftHand") &&
      stopped.holds.length === 0, "the specified fret finger sustains while the other hand stays free to hold");
    for (const sound of ["pluck", "strum"] as const) {
      const open: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanHandling.play(
        motionActionContext(body, {
          instrument: {
            type: "fretted", prop: guitar.subject, stop: "right", frets: 12,
            strings: [{ site: "open", pitch: 40 }], sound,
          },
          notes: [{ pitch: 40, time: 0, duration: 0.5 }],
        } satisfies IAutoMovieMotionHumanPlay, options),
      ));
      const touch: IAutoMovieMotionHumanPreparedContact | undefined = material(
        open,
        "guitar",
        "open",
      );
      assert.ok(touch?.region === "indexTipLeft" &&
        nclose(touch.start * open.end, eventTime(open, "note1"), EPSILON) &&
        nclose(touch.end, touch.start, EPSILON), `the opposite hand ${sound}s the open string on the beat`);
    }
    for (const [holds, axis] of [
      [{ right: "pick" }, "sides"],
      [{ left: guitar.subject }, "instrument.prop"],
    ] as const) {
      const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanHandling.play(
          motionActionContext(body, params, { ...options, holds }),
        ),
      );
      assert.deepEqual([refused.kind, refused.axis], ["affordance", axis], "custody refusal");
    }
  }

  /** Place the minimal playing sites in a fixed world frame. */
  function fixedInstrument(
    subject: string,
    affordances: readonly IAutoMovieAffordance[],
  ): IAutoMovieMotionHumanProp {
    return {
      subject,
      frame: {
        position: REST.root,
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      shapes: [],
      affordances,
      fixed: true,
    };
  }

  /** Find the published span on the named material. */
  function material(
    plan: IAutoMovieMotionHumanPrepared,
    subject: string,
    point: string,
  ): IAutoMovieMotionHumanPreparedContact | undefined {
    return plan.contacts.find(({ support }): boolean =>
      support.kind === "prop" && support.subject === subject && support.point === point,
    );
  }

  /** Read an action-local cue, failing the time check if it is absent. */
  function eventTime(plan: IAutoMovieMotionHumanPrepared, name: string): number {
    return plan.events.find((event): boolean => event.name === name)?.time ?? -Infinity;
  }

  /** The right segment's constant term is the travel at a hold's key. */
  function travelAt(
    curve: IAutoMovieMotionHumanPreparedCurve,
    time: number,
    expected: number,
  ): boolean {
    const key: number = curve.times.findIndex((t: number): boolean =>
      nclose(t, time, EPSILON),
    );
    return key >= 0 && nclose(curve.coefficients[key * (curve.degree + 1)]!, expected, EPSILON);
  }

  /** Evaluate the last drive segment at its right endpoint. */
  function released(curve: IAutoMovieMotionHumanPreparedCurve): boolean {
    const last: number = curve.times.at(-1)! - curve.times.at(-2)!;
    const rest: number = curve.coefficients.slice(-(curve.degree + 1)).reduce(
      (sum: number, coefficient: number, power: number): number =>
        sum + coefficient * last ** power,
      0,
    );
    return nclose(rest, 0, EPSILON);
  }

  test("Pin the prepared string and keyboard performance", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    verifyKeyboardAndPedal(body);
    verifyFretted(body);
  });
});

describe("perform carried grasp", () => {
  /**
   * A prop a hand took hold of and still holds is carried with the grasp the
   * taking action closed on it: the carry captures that action's finger joints
   * (`ICarry.digits`) and the displayed pose of every later action writes them,
   * so the carrying action's own hand does not return under the held prop.
   *
   * A performer picks up a basketball with the right hand and then walks 1.2 m
   * holding it. The walk's stock swing yields to the hold. The same walk with
   * empty hands shows the relaxed finger curl.
   *
   * Scenarios:
   *
   * 1. The ball is held through the walk.
   * 2. The right hand's finger joints are the same at 0.2 s and at 0.5 s into the
   *    walk, to rounding: the kept grasp, not the walk's own hand.
   * 3. They are the grasp: some finger joint differs by more than 5 degrees from the
   *    same walk with nothing held.
   * 4. They continue the pickup's grasp: no finger joint turns by more than half a
   *    degree from the pickup's last displayed frame (1/96 s before its end) to
   *    the walk's first.
   * 5. The ball starts at its staged frame and follows the wrist's rigid
   *    displacement after closure. Seeking back and replaying gives the same frame.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the pickup, the held ball, the walk and what the kept grasp must and must not equal.
   * @evidence contracts/development/testing.md#behavioral-verification Plans the stock pickup and walk in a performance and reads the displayed finger joints, against the walk with nothing held.
   * @evidence contracts/development/testing.md#independent-expectations A kept grasp is constant while carried, differs from an empty hand's stock curl by more than the 5 degrees a grasp closes it, and joins the pickup's last frame within the half degree a 96 Hz frame allows a held hand.
   */
  test("A prop a hand took hold of and still holds is carried with the grasp the taking action closed on it: the carry captures that action's finger joints (`ICarry.digits`) and the displayed pose of every later action writes them, so the carrying action's own hand does not return under the held prop", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const model = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({
      id: "ball",
      kind: "basketball",
    }));
    const ball: IAutoMovieMotionHumanProp = {
      subject: "ball",
      frame: {
        position: { x: -0.3, y: 0.9, z: 0.4 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      shapes: model.shapes(),
      affordances: model.affordances,
      body: model.body,
    };
    const performer: IAutoMovieMotionHumanPerformer = {
      subject: "a",
      body,
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "elite" },
    };
    const walkAction = {
      name: "walk",
      anchor: "carry",
      template: AutoMovieMotionHumanGait.walk,
      params: { to: { x: 0, y: 0, z: 1.2 }, pace: "normal" as const },
    };
    const carrying: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "carried-grasp",
        performers: [performer],
        props: [ball],
        composition: AutoMovieMotionHumanChain.subject("a")
          .play({
            name: "pickUp",
            anchor: "pickup",
            template: AutoMovieMotionHumanHandling.pickUp,
            params: { prop: "ball", handle: "grip", lift: 0, hand: "right" },
          })
          .play(walkAction).node,
      });
    const empty: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "carried-grasp",
        performers: [performer],
        props: [],
        composition: AutoMovieMotionHumanChain.subject("a").play(walkAction).node,
      });
    const fingers = (
      pose: ReturnType<AutoMovieMotionHumanPerformance["pose"]>,
      seconds: number,
    ): Map<AutoMovieHumanoidBone, IAutoMovieJointPose> =>
      new Map(
        pose(seconds)
          .joints.filter((joint: IAutoMovieJointPose): boolean =>
            /^right(Thumb|Index|Middle|Ring|Little)/.test(joint.bone),
          )
          .map((joint: IAutoMovieJointPose) => [joint.bone, joint] as const),
      );
    const turn = (
      a: Map<AutoMovieHumanoidBone, IAutoMovieJointPose>,
      b: Map<AutoMovieHumanoidBone, IAutoMovieJointPose>,
    ): number => {
      let most: number = 0;
      for (const bone of new Set([...a.keys(), ...b.keys()])) {
        const x: IAutoMovieJointPose | undefined = a.get(bone);
        const y: IAutoMovieJointPose | undefined = b.get(bone);
        most = Math.max(
          most,
          Math.hypot(
            (x?.flexion ?? 0) - (y?.flexion ?? 0),
            (x?.abduction ?? 0) - (y?.abduction ?? 0),
            (x?.twist ?? 0) - (y?.twist ?? 0),
          ),
        );
      }
      return most;
    };
    const [pickup, walk] = carrying.segments("a");
    const carryingPose = carrying.pose(performer.subject);
    const emptyPose = empty.pose(performer.subject);
    const start: number = walk!.entryTime;
    const still: number = empty.segments("a")[0]!.entryTime;
    const closed: number = requireHumanValidation(carrying.time({
      of: "pickup",
      event: "gripClosed",
    }));

    // 1. Held.
    assert.ok(carrying
        .play("ball")
        .events.some(
          (event) =>
            event.kind === "hold" &&
            event.subject === performer.subject &&
            event.hands.length === 1 &&
            event.hands[0] === "right" &&
            nclose(event.start, closed, 1e-9) &&
            event.end >= walk!.end - 1e-9,
        ), "the right hand takes possession at closure and holds through the walk");

    // 2. Constant.
    const kept = fingers(carryingPose, start + 0.2);
    assert.ok(kept.size > 0 && turn(kept, fingers(carryingPose, start + 0.5)) < 1e-9, "the kept grasp stays still while carried");

    // 3. Not the empty hand's.
    assert.ok(turn(kept, fingers(emptyPose, still + 0.2)) > 5, "the kept grasp is not the walk's own hand");

    // 4. Continuous with the pickup.
    assert.ok(turn(
        fingers(carryingPose, pickup!.end - 1 / 96),
        fingers(carryingPose, start),
      ) < 0.5, "the kept grasp joins the pickup's last frame");

    // The ball's staged frame stands at closure. A rigid wrist displacement
    // carries it from there, with the hand socket's fixed offset cancelling.
    const socket = body.surfaces.sockets.gripRight;
    const wristSlot: number = AutoMovieEngineBoneIndex[socket.bone];
    const readBones = carrying.preparePerformer(performer.subject)
      .prepareBones([socket.bone]);
    const wrist: IAutoMovieResolvedBone = readBones(closed)[wristSlot]!;
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      wrist.worldRotation,
    );
    const stagedOffset = AutoMovieEngineVector3.subtract(
      ball.frame.position,
      wrist.worldPosition,
    );
    // The fitted hand trajectory holds its exact keys. Between keys, allow its
    // millimetre origin error and the 0.02 rad turn over the ball's grip offset.
    const { point: socketPoint } =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(socket)(
        wrist,
      );
    const angularBudget: number = 0.02;
    const positionBudget: number =
      1e-3 +
      AutoMovieEngineVector3.distance(ball.frame.position, socketPoint) *
        angularBudget;
    const later: number = start + 0.5;
    const readProp = carrying.prop(ball.subject);
    const carriedFrame: IAutoMovieRigidTransform = readProp(later);
    for (const seconds of [closed - 1 / 96, closed, start, later]) {
      const shown: IAutoMovieRigidTransform = readProp(seconds);
      let expected: IAutoMovieRigidTransform = ball.frame;
      if (seconds > closed) {
        const carried: IAutoMovieResolvedBone = readBones(seconds)[wristSlot]!;
        const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
          carried.worldRotation,
          inverse,
        );
        expected = {
          position: AutoMovieEngineVector3.add(
            carried.worldPosition,
            AutoMovieEngineQuaternion.rotateVector(turn, stagedOffset),
          ),
          rotation: AutoMovieEngineQuaternion.multiply(turn, ball.frame.rotation),
        };
      }
      assert.ok(vclose(
          shown.position,
          expected.position,
          seconds === later ? positionBudget : 1e-9,
        ) &&
          qclose(
            shown.rotation,
            expected.rotation,
            seconds === later ? 1 - Math.cos(angularBudget / 2) : 1e-12,
          ), `the staged or carried ball at ${seconds} s`);
    }
    assert.deepStrictEqual(readProp(later), carriedFrame, "seeking back through closure keeps the same carried frame on replay");
  });
});

describe("handling pick up round rail reach", () => {
  /** The bench's height, metres, as the shared carry stages it. */
  const BENCH_HEIGHT: number = 0.9;

  /**
   * A pick up of a round rail whose untilted grasp the arm can only take with
   * its wrist clamped off the asked attitude takes a grasp the arm meets.
   *
   * Scenarios:
   *
   * 1. Stand beside a carton on a bench, facing along its side rail, and pick
   *    the rail up with the near hand without lifting it: the untilted grasp
   *    asks the hand a turn its forearm and wrist cannot hold.
   * 2. At the grip's closure the rail lies in the palm's plane within the held
   *    attitude's tolerance (`HumanArmTrajectoryTerms.TURN`), whatever the
   *    hand's roll about the rail, and the palm lies on the rail's surface (its
   *    radius from the axis) within the contact tolerance.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the clamped untilted grasp and the met grasp the pick up must take instead.
   * @evidence contracts/development/testing.md#behavioral-verification Plans the product's pick up over a stored body, the stock carton and workbench, and reads the displayed hand at the grip's closure.
   * @evidence contracts/development/testing.md#independent-expectations A power grip lays the wrapped bar on the palm, so the rail's axis is square to the palm's normal, a relation a roll about the rail keeps, and the palm lies the bar's radius (half its 36 mm aperture) from the axis; a joint on its range end is legal, so only the grasp's own attitude and place are read, against the planner's turn tolerance and the 1 mm contact tolerance.
   */
  test("A pick up of a round rail whose untilted grasp the arm can only take with its wrist clamped off the asked attitude takes a grasp the arm meets", () => {
    const { body } = FamilyCaseKit.body("m-average");
    const model =
      requireArchetypeFixture(AutoMovieArchetypeBox.create({
        width: 0.43,
        height: 0.33,
        depth: 0.36,
        sideHandles: true,
      }));
    const carton: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "carton",
      model,
      { at: { x: 0, y: BENCH_HEIGHT, z: 0.37 }, yaw: 0 },
    );
    const bench = AutoMovieMotionHumanObject.prop(
      "bench",
      requireArchetypeFixture(AutoMovieArchetypeTable.create({ kind: "workbench", height: BENCH_HEIGHT })),
      { at: { x: 0, y: 0, z: 0.37 }, yaw: 0, fixed: true },
    );
    const film: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "round-rail-reach",
        performers: [
          {
            subject: "carrier",
            body,
            at: { x: -0.57, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [carton, bench],
        composition: AutoMovieMotionHumanChain.subject("carrier")
          .play({
            name: "pickUp",
            anchor: "take",
            template: AutoMovieMotionHumanHandling.pickUp,
            params: { prop: "carton", handle: "right", hand: "left", lift: 0 },
          })
          .play({
            name: "stand",
            template: AutoMovieMotionHumanEveryday.stand,
            params: { hold: 0.2 },
          }).node,
      });
    const closed: number = requireHumanValidation(film.time({ of: "take", event: "gripClosed" }));
    const palm = humanHandPrepareFrame(
      body,
      "left",
      "palm",
    )(film.bones("carrier")(closed));
    const placed: IAutoMovieRigidTransform = film.prop("carton")(closed);
    const rail: IAutoMovieAffordance = model.affordances.find(
      (a: IAutoMovieAffordance): boolean => a.id === "right",
    )!;
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      placed.position,
      AutoMovieEngineQuaternion.rotateVector(
        placed.rotation,
        rail.frame.translation,
      ),
    );
    // The carton's round bars run along its depth, its +Z.
    const along: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineQuaternion.rotateVector(placed.rotation, {
        x: 0,
        y: 0,
        z: 1,
      }),
    );
    const radius: number = rail.aperture! / 2;
    const off: number =
      (Math.asin(
        Math.min(
          1,
          Math.abs(
            AutoMovieEngineVector3.dot(
              AutoMovieEngineVector3.normalize(palm.normal),
              along,
            ),
          ),
        ),
      ) *
        180) /
      Math.PI;
    assert.ok(off <= AutoMovieEngineRomTolerance, `the rail lies in the palm's plane (${off.toFixed(4)} degrees off)`);
    const from: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      palm.point,
      centre,
    );
    const miss: number = AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.addScaled(
        from,
        along,
        -AutoMovieEngineVector3.dot(from, along),
      ),
    );
    assert.ok(Math.abs(miss - radius) <= HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000, `the palm lies on the rail's surface (${(miss * 1000).toFixed(3)} mm from its axis)`);
  });
});

describe("handling pickup digit trajectory", () => {
  const LIFT: number = 0.1;

  const RADIUS: number = 0.035;

  const SEED: string = "grasp-qa-a";

  const PARAMS = {
    prop: "bottle",
    handle: "handle",
    hand: "right",
    lift: LIFT,
  } satisfies IAutoMovieMotionHumanPickUp.IParams;

  const CLOCK_ERROR: number = 1e-9;

  const LOAD_SECONDS: number = 0.15;

  // McIntosh et al. (2018), Table 1, at its shortest measured amplitude.
  const LIFT_SECONDS: number = -0.30607 + 0.29727 * Math.log10(170);

  const RETAIN = {
    window: { start: "lifted", end: 1 },
    kind: "inertialize",
    entry: 0,
    blend: 0.3,
    keep: ["grip"],
  } as const;

  const CUTS: IAutoMovieMotionHumanPreparedCuts = {
    stand: [
      {
        window: { start: 0, end: "gripClosed" },
        kind: "inertialize",
        entry: 0,
        blend: 0.3,
      },
      RETAIN,
    ],
    walk: [RETAIN],
  };

  /** Declare a planted quiet fixture without preparing a standing performance. */
  function readyStance(
    body: IAutoMovieMotionHumanBody,
  ): IAutoMovieMotionHumanPosture {
    const root: IAutoMovieVector3 = { x: 0, y: -0.005, z: body.upright.lean };
    const turn: (degrees: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
    function foot(
      side: AutoMovieHumanSide,
      toesOut: number,
    ): IAutoMovieHumanLimbGoal {
      const ankle: IAutoMovieVector3 =
        body.rest[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
      const knee: IAutoMovieVector3 =
        body.rest[AutoMovieEngineBoneIndex[`${side}LowerLeg`]]!;
      const toes: IAutoMovieVector3 =
        body.rest[AutoMovieEngineBoneIndex[`${side}Toes`]]!;
      const rotation: IAutoMovieQuaternion = turn(toesOut);
      return {
        point: { ...ankle, y: body.measure.ankleHeight },
        bend: AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.add(root, knee),
          AutoMovieEngineQuaternion.rotateVector(rotation, { x: 0, y: 0, z: 1 }),
        ),
        planted: true,
        contact: AutoMovieEngineVector3.subtract(toes, ankle),
        rotation,
      };
    }
    return {
      root,
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: { ...body.relaxed, ...body.upright.joints },
      limbs: { leftLeg: foot("left", 7), rightLeg: foot("right", -7) },
    };
  }

  /**
   * Pin the pickup plan's rigid grip, load, lift and carry on one stored body.
   *
   * Scenarios:
   *
   * 1. The right hand takes a rigid bottle at closure. Its plan declares the
   *    same grip through the load, lift and carry, with the published cut rows.
   * 2. Composing the closure offset on a sampled grip shows half the requested
   *    vertical lift halfway through lift and the full lift at its endpoint.
   * 3. Zero lift takes the grip in place. A negative lift refuses on `lift`.
   * 4. A hand steadying the other hand's prop cannot lift it independently.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the grip, clock, cuts, rigid lift and typed refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public pickup command directly with one stored body and a fixed capsule. Reads the plan, its isolated posture and the public grip frame.
   * @evidence contracts/development/testing.md#independent-expectations The published loading time is 150 ms and the 100 mm lift uses the timing law's 170 mm floor. The minimum-jerk lift reaches half height at half time, with unchanged bottle attitude. A rigid prop composes its closure offset on the later displayed grip.
   */
  test("Pin the pickup plan's rigid grip, load, lift and carry on one stored body", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanPosture = readyStance(body);
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const pose: IAutoMoviePose = display(standing);
    const shoulder: IAutoMovieVector3 = body.poseResolution
      .prepareBones(["rightUpperArm"])
      .map(pose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const { bottle } = pickUpBottle(
      body,
      shoulder,
      RADIUS,
      PARAMS.prop,
      PARAMS.handle,
    );
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPickUp.IParams> =
      {
        ...motionActionContext<IAutoMovieMotionHumanPickUp.IParams>(body, PARAMS, {
          pose,
          posture: standing,
          props: [bottle],
          seed: SEED,
        }),
        random: motionActionContext.random(SEED, "a", "take", 1),
        settled: true,
      };
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanHandling.pickUp(context));
    assert.deepStrictEqual([motion.decisive, ...motion.events.map((event) => event.name)], ["gripClosed", "gripClosed", "grip", "liftOff", "lifted", "upright"], "the decisive event and named instants");
    const [closed, grip, loaded, lifted, upright]: readonly number[] =
      motion.events.map((event): number => event.time);
    assert.ok(nclose(grip!, closed!, CLOCK_ERROR) &&
        nclose(loaded! - closed!, LOAD_SECONDS, CLOCK_ERROR) &&
        nclose(lifted! - loaded!, LIFT_SECONDS, CLOCK_ERROR) &&
        nclose(upright!, motion.end, CLOCK_ERROR) &&
        0 < closed! &&
        lifted! < upright!, "the grip loads and lifts on the authored clock");
    assert.ok(motion.defaults.some(
        (use) =>
          use.key === "grip.load" &&
          typeof use.value === "number" &&
          nclose(use.value, LOAD_SECONDS, CLOCK_ERROR),
      ) && !motion.defaults.some((use) => use.key === "lift.height"), "the plan reports the shared load time and uses the explicit lift");
    const contact = motion.contacts.find(
      (window): boolean => window.kind === "grip" && window.part === "rightHand",
    );
    assert.ok(motion.holds.length === 1 &&
        motion.holds[0]?.side === PARAMS.hand &&
        motion.holds[0]?.prop === PARAMS.prop &&
        nclose(motion.holds[0].start * motion.end, closed!, CLOCK_ERROR) &&
        contact?.support.kind === "prop" &&
        contact.support.subject === PARAMS.prop &&
        contact.support.followDisplayedHand === true &&
        contact.inHand === undefined &&
        nclose(contact.start * motion.end, closed!, CLOCK_ERROR) &&
        nclose(contact.end, 1, CLOCK_ERROR), "rigid custody starts at closure and lasts through carry");
    assert.deepStrictEqual({ ...motion.interrupts }, CUTS, "the declared cut rows");

    const posture: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const bones: ReturnType<typeof body.poseResolution.prepareBones> =
      body.poseResolution.prepareBones([body.surfaces.sockets.gripRight.bone]);
    const socket: ReturnType<typeof AutoMovieMotionHumanObject.prepareGrip> =
      AutoMovieMotionHumanObject.prepareGrip(body, { side: PARAMS.hand });
    function hand(t: number): IAutoMovieRigidTransform {
      return socket(bones.map(display(posture(t, [], undefined, standing))));
    }
    const local: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareRelative(hand(closed!))(bottle.frame);
    const attitudeError: number =
      1 - Math.cos((AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 360);
    for (const [t, height] of [
      [lifted!, LIFT],
      [(loaded! + lifted!) / 2, LIFT / 2],
      [loaded!, 0],
      [lifted!, LIFT],
    ] as const) {
      const shown: IAutoMovieRigidTransform =
        AutoMovieEngineRigidTransform.prepareCompose(hand(t))(local);
      assert.ok(vclose(
          shown.position,
          { ...bottle.frame.position, y: bottle.frame.position.y + height },
          AutoMovieEngineFilmTolerance.SITE,
        ) && qclose(shown.rotation, bottle.frame.rotation, attitudeError), "the seated bottle translates vertically with fixed attitude");
    }

    const inPlace: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanHandling.pickUp({
        ...context,
        params: { ...PARAMS, lift: 0 },
      }));
    const closedInPlace = inPlace.events.find(
      (event) => event.name === "gripClosed",
    );
    const liftedInPlace = inPlace.events.find((event) => event.name === "lifted");
    assert.ok(closedInPlace !== undefined &&
        liftedInPlace !== undefined &&
        nclose(closedInPlace.time, liftedInPlace.time, CLOCK_ERROR) &&
        !inPlace.events.some((event) => event.name === "liftOff") &&
        inPlace.holds[0]?.prop === PARAMS.prop, "zero lift closes and keeps the grip without a lift-off");
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanHandling.pickUp({
          ...context,
          params: { ...PARAMS, lift: -1e-6 },
        }),
    );
    assert.deepStrictEqual([refused.kind, refused.axis, refused.feasible], [
        "parameter",
        "lift",
        { kind: "range", minimum: 0, maximum: null, unit: "m" },
      ], "negative lift refuses on the lift parameter");
    const steadying: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanHandling.pickUp({
          ...context,
          entry: { ...context.entry, holds: { left: PARAMS.prop } },
        }),
    );
    assert.deepStrictEqual([steadying.kind, steadying.axis, steadying.feasible], ["parameter", "lift", { kind: "range", minimum: 0, maximum: 0, unit: "m" }], "the steadying hand admits only zero lift");
    const supported: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanHandling.pickUp({
      ...context,
      params: { ...context.params, lift: 0 },
      entry: { ...context.entry, holds: { left: PARAMS.prop } },
    }));
    assert.equal(supported.holds[0]?.side, "right", "the free hand keeps the new grip");
    assert.equal(supported.holds[0]?.prop, PARAMS.prop);
    assert.deepEqual(
      supported.contacts.find(({ part, kind }) => part === "rightHand" && kind === "grip")?.support,
      { kind: "prop", subject: PARAMS.prop, carries: false },
      "the steadying window leaves the carry with the original hand",
    );
  });
});

describe("handling put down plan", () => {
  const MARK: IAutoMovieVector3 = { x: 0.32, y: 0.86, z: 0.37 };

  const CLOCK_ERROR: number = 1e-9;

  const REST_ERROR: number = 0.01;

  /**
   * Pin the left-hand carton's placement, release and available cuts.
   *
   * Scenarios:
   *
   * 1. The grip ends at placement and the fingers finish opening 0.2 s later.
   * 2. Standing and walking become available at release.
   * 3. The carton rests within 10 mm of its mark at placement, release and end.
   */
  test("Pin the left-hand carton's placement, release and available cuts", async () => {
    const performance: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "initial-hold",
        performers: [
          {
            subject: "mover",
            body: await humanFixtureBody("m-average"),
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [
          {
            ...AutoMovieMotionHumanObject.prop(
              "carton",
              requireArchetypeFixture(AutoMovieArchetypeBox.create({
                width: 0.43,
                height: 0.33,
                depth: 0.36,
                sideHandles: true,
              })),
              { at: { x: 0, y: 0.8, z: 0.45 }, yaw: 0 },
            ),
            held: { subject: "mover", side: "left", site: "left" },
          },
        ],
        composition: AutoMovieMotionHumanChain.subject("mover").play(
          AutoMovieMotionHumanHandling.putDownPlaying({
            type: "world",
            prop: "carton",
            hand: "left",
            to: MARK,
          }),
        ).node,
      });
    const { motion, offset }: IAutoMovieMotionHumanSegment =
      performance.segments("mover")[0]!;
    assert.deepStrictEqual(motion.decisive, "placed", "decisive placement");
    assert.deepStrictEqual(motion.events.map((event) => event.name), ["placed", "release"], "set-down events in order");
    const placed: number = motion.events[0]!.time;
    const release: number = motion.events[1]!.time;
    const grip: IAutoMovieMotionHumanPreparedContact | undefined =
      motion.contacts.find(
        (contact) =>
          contact.kind === "grip" &&
          contact.part === "leftHand" &&
          contact.support.kind === "prop" &&
          contact.support.subject === "carton",
      );
    assert.ok(grip !== undefined &&
        nclose(grip.start, 0, CLOCK_ERROR) &&
        nclose(grip.end * motion.end, placed, CLOCK_ERROR) &&
        motion.holds.length === 0, "the grip lasts from entry to placement");
    assert.ok(placed > 0 &&
        nclose(release - placed, 0.2, CLOCK_ERROR) &&
        release < motion.end, "placement and opening precede the hand's return");
    assert.ok(motion.defaults.some(
        (use) =>
          use.key === "place.setback" &&
          typeof use.value === "number" &&
          nclose(use.value, 0.05, CLOCK_ERROR),
      ) &&
        motion.defaults.some(
          (use) =>
            use.key === "grip.open" &&
            typeof use.value === "number" &&
            nclose(use.value, 0.2, CLOCK_ERROR),
        ), "the set-down reports its provisional setback and opening time");
    const rows = [
      {
        window: { start: "release", end: 1 },
        kind: "inertialize",
        entry: 0,
        blend: 0.3,
      },
    ] as const;
    assert.deepStrictEqual({ ...motion.interrupts }, {
      stand: rows,
      walk: rows,
    }, "cuts after release");
    const carton: ReturnType<AutoMovieMotionHumanPerformance["prop"]> =
      performance.prop("carton");
    for (const time of [placed, motion.end, release, placed])
      assert.ok(AutoMovieEngineVector3.distance(carton(offset + time).position, MARK) <=
          REST_ERROR, `the carton rests within 10 mm of its mark at ${time} s`);
  });
});

describe("handling selective set down", () => {
  function die(subject: string, at: IAutoMovieVector3): IAutoMovieMotionHumanProp {
    return AutoMovieMotionHumanObject.prop(
      subject,
      AutoMovieArchetypeDie.create({ id: subject }),
      { at, yaw: 0 },
    );
  }

  function take(
    chain: AutoMovieMotionHumanChain,
    prop: IAutoMovieMotionHumanProp,
    side: "left" | "right",
    lift?: number,
  ): AutoMovieMotionHumanChain {
    return chain.play({
      name: "pickUp",
      template: AutoMovieMotionHumanHandling.pickUp,
      params: { prop: prop.subject, handle: "grip", hand: side, lift },
    });
  }

  function sameFrame(
    actual: IAutoMovieRigidTransform,
    expected: IAutoMovieRigidTransform,
    tolerance: number,
  ): void {
    assert.ok(vclose(actual.position, expected.position, tolerance));
    assert.ok(qclose(actual.rotation, expected.rotation, tolerance));
  }

  function flexion(pose: IAutoMoviePose, bone: AutoMovieHumanoidBone): number {
    return pose.joints.find((joint) => joint.bone === bone)?.flexion ?? 0;
  }

  /** Stage the bench, the three dice and the episode chains once for the describe. */
  async function prepareStage() {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const bench = requireArchetypeFixture(AutoMovieArchetypeTable.create({ kind: "workbench" }));
    const benchAt: IAutoMovieVector3 = { x: 0, y: 0, z: 0.72 };
    const top: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      benchAt,
      bench.affordances.find((site) => site.id === "top")!.frame.translation,
    );
    const tabletop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "bench",
      bench,
      { at: benchAt, yaw: 0, fixed: true },
    );
    const selected: IAutoMovieMotionHumanProp = die("chosen", {
      x: -0.28,
      y: top.y,
      z: 0.48,
    });
    const retained: IAutoMovieMotionHumanProp = die("keeper", {
      x: -0.18,
      y: top.y,
      z: 0.49,
    });
    const other: IAutoMovieMotionHumanProp = die("other", {
      x: 0.26,
      y: top.y,
      z: 0.47,
    });
    const params: IAutoMovieMotionHumanSelectiveSetDown.IStage = {
      id: "two-dice",
      performer: "worker",
      hand: "right",
      selected: { prop: selected.subject, grip: "grip" },
      retained: { prop: retained.subject, grip: "grip" },
      table: {
        prop: tabletop.subject,
        face: "top",
        mark: { x: -0.29, y: 0, z: -0.12 },
      },
    };
    const retainedMark: IAutoMovieVector3 = { x: -0.06, y: top.y, z: 0.61 };
    const base: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
      params.performer,
    ).play({
      name: "stand",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 0.3, sway: 0 },
    });
    const lead: AutoMovieMotionHumanChain = take(base, other, "left", 0.06);
    const follow: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
      params.performer,
    )
      .play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 0.2, sway: 0 },
      })
      .play({
        name: "putDown",
        template: AutoMovieMotionHumanHandling.putDown,
        params: {
          type: "world",
          prop: retained.subject,
          hand: "right",
          to: retainedMark,
        },
      });
    const staged: AutoMovieMotionHumanChain =
      requireMotionValue(AutoMovieMotionHumanSelectiveSetDown.stage(params)).chain;
    function film(
      composition: IAutoMovieComposition,
      props: readonly IAutoMovieMotionHumanProp[],
    ): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "two-loose-dice",
        performers: [
          {
            subject: params.performer,
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [...props],
        composition,
      });
    }
    return {
      body,
      top,
      tabletop,
      selected,
      retained,
      other,
      params,
      retainedMark,
      base,
      lead,
      follow,
      staged,
      film,
    };
  }

  let staging: ReturnType<typeof prepareStage> | undefined;

  function stage(): ReturnType<typeof prepareStage> {
    return (staging ??= prepareStage());
  }

  /**
   * One hand carries two separate dice and leaves only the named die on a mark.
   *
   * Scenarios:
   *
   * 1. The left hand keeps a separate task prop. The right hand picks up the
   *    keeper, moves it into the palm, and picks up the selected die. The two
   *    paths stay separated while both belong to the same hand, with both feet
   *    remaining on their entry contacts through the trunk's reach.
   * 2. The selected die comes to rest on the table while the pinch opens and
   *    the palm digits retain their grip. An ordinary following placement uses
   *    the keeper with the same hand.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States each item's custody and the difference between the explicit episode and ordinary pickups.
   * @evidence contracts/development/testing.md#behavioral-verification Plays the native episode and its ordinary successor through the performance entry point.
   * @evidence contracts/development/testing.md#independent-expectations Closure order determines ownership. Displayed entry feet, a material box distance, wrist-local transforms, digit separation, and the authored tabletop plane and mark independently constrain each path.
   */
  test("One hand carries two separate dice and leaves only the named die on a mark", async () => {
    const {
      body,
      top,
      tabletop,
      selected,
      retained,
      other,
      params,
      retainedMark,
      lead,
      follow,
      staged,
      film,
    } = await stage();
    const performance: AutoMovieMotionHumanPerformance = film(
      { type: "sequence", parts: [lead.node, staged.node, follow.node] },
      [tabletop, selected, retained, other],
    );
    assert.deepEqual(performance.errors, []);
    const retainedGrip: number = requireMotionValue(performance.time({
      of: params.id,
      event: "retainedGrip",
    }));
    const selectedGrip: number = requireMotionValue(performance.time({
      of: params.id,
      event: "selectedGrip",
    }));
    const settled: number = requireMotionValue(performance.time({ of: params.id, event: "settled" }));
    const released: number = requireMotionValue(performance.time({
      of: params.id,
      event: "release",
    }));
    const action: IAutoMovieMotionHumanSegment = performance
      .segments(params.performer)
      .find((segment) => segment.id === params.id)!;
    assert.ok(action.entryTime < retainedGrip && retainedGrip < selectedGrip);
    assert.ok(
      selectedGrip < settled && settled < released && released < action.end,
    );
    assert.deepEqual(
      action.motion.holds.map(({ prop, side }) => ({ prop, side })),
      [
        { prop: retained.subject, side: "right" },
        { prop: other.subject, side: "left" },
      ],
    );
    assert.deepEqual(
      action.motion.mounts.map((mount) => mount.prop),
      [selected.subject],
    );

    const step: number = 1e-5;
    const millimetre: number = 0.001;
    const shownSelected: (t: number) => IAutoMovieRigidTransform = performance.prop(
      selected.subject,
    );
    const shownRetained: (t: number) => IAutoMovieRigidTransform = performance.prop(
      retained.subject,
    );
    const shownOther: (t: number) => IAutoMovieRigidTransform = performance.prop(
      other.subject,
    );
    const selectedReader: IAutoMovieMotionHumanPropReader = action.context.prop(
      selected.subject,
    );
    const retainedReader: IAutoMovieMotionHumanPropReader = action.context.prop(
      retained.subject,
    );
    const otherReader: IAutoMovieMotionHumanPropReader = action.context.prop(
      other.subject,
    );
    const hand = { subject: params.performer, side: "right" } as const;
    assert.equal(retainedReader.holderAt!(retainedGrip - step), undefined);
    assert.deepEqual(retainedReader.holderAt!(retainedGrip + step), hand);
    assert.equal(selectedReader.holderAt!(selectedGrip - step), undefined);
    assert.deepEqual(selectedReader.holderAt!(selectedGrip + step), hand);
    assert.deepEqual(retainedReader.holderAt!(selectedGrip + step), hand);
    assert.equal(selectedReader.holderAt!(settled + step), undefined);
    assert.deepEqual(selectedReader.mountAt!(settled + step), {
      prop: tabletop.subject,
      point: "top",
    });
    assert.deepEqual(retainedReader.holderAt!(released + step), hand);
    assert.deepEqual(retainedReader.holderAt!(action.end + step), hand);

    const performer: ReturnType<typeof performance.preparePerformer> =
      performance.preparePerformer(params.performer);
    const wrist: (t: number) => IAutoMovieResolvedBones =
      performer.prepareBones(["leftHand", "rightHand"]);
    const feet: (t: number) => IAutoMovieResolvedBones =
      performer.prepareBones(["leftFoot", "rightFoot"]);
    const entryFeet: IAutoMovieResolvedBones = feet(action.entryTime);
    for (const t of [retainedGrip, selectedGrip, settled, released]) {
      const shown: IAutoMovieResolvedBones = feet(t);
      for (const index of [
        AutoMovieEngineBoneIndex.leftFoot,
        AutoMovieEngineBoneIndex.rightFoot,
      ])
        sameFrame(
          AutoMovieEngineRigidTransform.bone(shown[index]!),
          AutoMovieEngineRigidTransform.bone(entryFeet[index]!),
          millimetre,
        );
    }
    function inHand(
      side: "leftHand" | "rightHand",
      prop: IAutoMovieRigidTransform,
      t: number,
    ): IAutoMovieRigidTransform {
      return AutoMovieEngineRigidTransform.prepareRelative(
        AutoMovieEngineRigidTransform.bone(wrist(t)[AutoMovieEngineBoneIndex[side]]!),
      )(prop);
    }
    sameFrame(shownRetained(retainedGrip - step), retained.frame, millimetre);
    sameFrame(shownSelected(selectedGrip - step), selected.frame, millimetre);
    const selectedLock: IAutoMovieRigidTransform = inHand(
      "rightHand",
      shownSelected(selectedGrip + step),
      selectedGrip + step,
    );
    const retainedLock: IAutoMovieRigidTransform = inHand(
      "rightHand",
      shownRetained(selectedGrip + step),
      selectedGrip + step,
    );
    const leftLock: IAutoMovieRigidTransform = inHand(
      "leftHand",
      shownOther(action.entryTime),
      action.entryTime,
    );
    const benchTop: IAutoMoviePhysicalShape = tabletop.shapes!.find(
      ({ id }) => id === "top",
    )!;
    const thumbBone: AutoMovieHumanoidBone = "leftThumbDistal";
    const thumb = body.colliders.segments.find(({ bone }) => bone === thumbBone);
    assert.ok(thumb);
    const thumbRead = performer.prepareBones([thumbBone]);
    const thumbGaps = thumb.shapes.map((shape) =>
      AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shape, benchTop),
    );
    for (const t of [
      retainedGrip,
      selectedGrip,
      settled,
      released,
      action.end - step,
    ]) {
      const thumbFrame = AutoMovieEngineRigidTransform.prepareCompose(
        AutoMovieEngineRigidTransform.bone(thumbRead(t)[AutoMovieEngineBoneIndex[thumbBone]]!),
      )({ position: thumb.offset, rotation: thumb.rotation });
      assert.ok(
        thumbGaps.every((gap) => gap(thumbFrame, tabletop.frame) >= 0),
        `the opposite hand's thumb clears the bench at ${t.toFixed(3)} s`,
      );
      assert.deepEqual(otherReader.holderAt!(t), {
        subject: params.performer,
        side: "left",
      });
      sameFrame(inHand("leftHand", shownOther(t), t), leftLock, millimetre);
    }
    assert.ok(AutoMovieEngineVector3.distance(
      retainedLock.position,
      inHand("rightHand", shownRetained(retainedGrip + step), retainedGrip + step).position,
    ) > millimetre, "the keeper moves from the pinch into the palm");
    const separation = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
      selected.shapes![0]!,
      retained.shapes![0]!,
    );
    for (const t of [
      settled - step,
      selectedGrip + step,
      (settled + selectedGrip) / 2,
    ]) {
      sameFrame(
        inHand("rightHand", shownSelected(t), t),
        selectedLock,
        millimetre,
      );
      sameFrame(
        inHand("rightHand", shownRetained(t), t),
        retainedLock,
        millimetre,
      );
      assert.ok(separation(shownSelected(t), shownRetained(t)) > millimetre);
    }
    const landed: IAutoMovieRigidTransform = shownSelected(settled + step);
    sameFrame(landed, shownSelected(settled - step), millimetre);
    for (const t of [released + step, settled + step, action.end + step]) {
      sameFrame(shownSelected(t), landed, millimetre);
      sameFrame(
        inHand("rightHand", shownRetained(t), t),
        retainedLock,
        millimetre,
      );
      sameFrame(inHand("leftHand", shownOther(t), t), leftLock, millimetre);
    }
    const selectedShape: IAutoMoviePhysicalShape = selected.shapes![0]!;
    const centre: IAutoMovieVector3 = AutoMovieEngineRigidTransform
      .prepareCompose(landed)(selectedShape.transform).position;
    const mark: IAutoMovieVector3 = AutoMovieEngineRigidTransform
      .prepareCompose(requireMotionValue(performance.site(tabletop.subject, "top")(settled)))({
        position: params.table.mark,
        rotation: AutoMovieEngineQuaternion.identity(),
      }).position;
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    assert.ok(
      Math.hypot(centre.x - mark.x, centre.z - mark.z) <=
        AutoMovieEngineFilmTolerance.SELF,
    );
    const selectedBottom: number =
      AutoMovieEnginePhysics.preparePhysicalShapeSpan(selectedShape)(
        landed,
        up,
      )[0];
    const retainedBottom: number = AutoMovieEnginePhysics.preparePhysicalShapeSpan(
      retained.shapes![0]!,
    )(shownRetained(settled), up)[0];
    assert.ok(nclose(selectedBottom, top.y, millimetre));
    assert.ok(retainedBottom > top.y + millimetre);

    const pose: (t: number) => IAutoMoviePose = performance.pose(
      params.performer,
    );
    const before: IAutoMoviePose = pose(settled);
    const after: IAutoMoviePose = pose(released);
    const pinch: AutoMovieHumanoidBone[] = [
      "rightThumbProximal",
      "rightIndexProximal",
      "rightIndexIntermediate",
    ];
    const pocket: AutoMovieHumanoidBone[] = [
      "rightRingProximal",
      "rightRingIntermediate",
      "rightLittleProximal",
      "rightLittleIntermediate",
    ];
    assert.ok(
      pinch.some(
        (bone) => !nclose(flexion(before, bone), flexion(after, bone), 1),
      ),
      "the pinch opens",
    );
    assert.ok(
      pocket.every((bone) =>
        nclose(flexion(before, bone), flexion(after, bone), 1e-6),
      ),
      "the palm grip remains closed",
    );
    assert.ok(
      vclose(shownRetained(performance.end).position, retainedMark, 0.01),
    );
    sameFrame(shownSelected(performance.end), landed, millimetre);
  });

  /**
   * A missing or oversized loose item is refused, and an ordinary pickup
   * refuses a second item in the occupied hand.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Plays the denied acquisitions through the performance entry point.
   */
  test("A missing or oversized loose item and a second item in an occupied hand are refused", async () => {
    const { tabletop, selected, retained, base, staged, film } = await stage();
    const occupied = film(take(take(base, selected, "right"), retained, "right").node,
      [tabletop, selected, retained]).errors[0];
    assert.ok(
      occupied?.axis === "hand" &&
      occupied.reason.includes("right hand, which holds chosen") &&
      occupied.feasible?.kind === "alternatives" &&
      occupied.feasible.values.includes("left"),
    );
    const retainedShape: IAutoMoviePhysicalShape = retained.shapes![0]!;
    assert.ok(retainedShape.kind === "box");
    const oversized: IAutoMovieMotionHumanProp = {
      ...retained,
      shapes: [
        {
          ...retainedShape,
          halfExtents: { x: 0.05, y: 0.05, z: 0.05 },
          transform: {
            ...retainedShape.transform,
            position: { x: 0, y: 0.05, z: 0 },
          },
        },
      ],
    };
    const missing: AutoMovieMotionHumanPerformance = film(staged.node, [tabletop, selected]);
    assert.equal(missing.errors.length, 1);
    assert.equal(missing.errors[0]?.kind, "affordance");
    assert.equal(missing.errors[0]?.axis, "prop");
    assert.equal(missing.errors[0]?.value, retained.subject);
    assert.deepEqual(missing.schedule.entries, []);
    assert.deepEqual(missing.prop(selected.subject)(0), selected.frame);
    const refused = film(staged.node, [tabletop, selected, oversized]).errors[0];
    assert.ok(refused?.kind === "affordance" && refused.axis.startsWith("selectiveSetDown."),
      "the oversized item still has no admissible acquisition");
  });

  /**
   * The other hand peels a die from a preassembled stack the first hand holds.
   *
   * One prepared pickUp, no whole take: the right hand carries the bottom die
   * with the top die mounted on it, and the left hand takes the top die.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Prepares the public `Handling.pickUp` on a context whose right hand carries the stack.
   * @evidence contracts/development/testing.md#independent-expectations The left hand takes the top die in a grip window and keeps it, and the right hand, which holds the bottom die, is not used.
   */
  test("The other hand peels a die from a preassembled stack the first hand holds", async () => {
    const { body, tabletop, selected, retained } = await stage();
    const stackTop: IAutoMovieMotionHumanProp = {
      ...retained,
      mounted: {
        prop: selected.subject,
        point: "top",
        offset: {
          position: { x: 0, y: 0, z: 0 },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
      },
    };
    const peeled: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanHandling.pickUp(
      motionActionContext(
        body,
        { prop: stackTop.subject, handle: "grip", hand: "left" } satisfies IAutoMovieMotionHumanPickUp.IParams,
        {
          props: [tabletop, selected, stackTop],
          holds: { right: selected.subject },
          carried: {
            right: { position: { x: 0, y: -0.02, z: 0.04 }, rotation: AutoMovieEngineQuaternion.identity() },
          },
        },
      ),
    ));
    assert.ok(
      peeled.contacts.some((contact): boolean =>
        contact.part === "leftHand" &&
        contact.kind === "grip" &&
        contact.support.kind === "prop" &&
        contact.support.subject === stackTop.subject),
      "the left hand grips the top die",
    );
    assert.ok(
      peeled.holds.some(({ prop, side }): boolean => prop === stackTop.subject && side === "left"),
      "the left hand keeps the top die",
    );
    assert.ok(!humanMotionDrives(peeled, "right"), "the right hand, holding the bottom die, is not used");
  });
});

describe("handling take from carrier plan", () => {
  /**
   * Pin the displayed-object pickup's grip and its earlier standing cut.
   *
   * Scenarios:
   * 1. Take the displayed carton and keep the grip at closure.
   * 2. Walking still waits for lift completion. Negative lift is refused.
   */
  test("Pin the displayed-object pickup's grip and its earlier standing cut", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const carton: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "carton",
      requireArchetypeFixture(AutoMovieArchetypeBox.create({
        width: 0.43,
        height: 0.33,
        depth: 0.36,
        sideHandles: true,
      })),
      { at: { x: 0, y: 0.8, z: 0.37 }, yaw: 0 },
    );
    const params: IAutoMovieMotionHumanPickUp.IParams = {
      prop: carton.subject,
      handle: "right",
      hand: "left",
      lift: 0,
    };
    const context = motionActionContext(body, params, {
      props: [carton],
      at: { x: -0.57, y: 0, z: 0 },
    });
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanHandling.takeFromCarrier(context));
    assert.deepStrictEqual([motion.decisive, ...motion.holds.map(({ side, prop }) => [side, prop])], ["gripClosed", ["left", "carton"]], "take records closure and retains the carton");
    assert.deepStrictEqual(motion.interrupts.stand?.map(({ window, keep }) => [window.start, keep]), [
        [0, undefined],
        ["gripClosed", ["grip"]],
      ], "the standing cut takes the closed grip");
    assert.deepStrictEqual(motion.interrupts.walk?.[0]?.window.start, "lifted", "walking still waits for lift");
    assert.deepStrictEqual(readMotionFinding(
        AutoMovieMotionHumanHandling.takeFromCarrier({
          ...context,
          params: { ...params, lift: -0.01 },
        }),
      ).axis, "lift", "negative lift stays refused");
  });
});

/**
 * Pick a side-handled carton up by either rail: the displayed index and middle
 * pads approach clear of the bar and close onto it without entering it.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the approach clearance, the closure contact and the hold through loading on each rail.
 * @evidence contracts/development/testing.md#behavioral-verification Plays ordinary pickups of the stock carton's left and right rails by two performers and reads the displayed palm and pads every 5 ms over the last 0.3 s before closure.
 * @evidence contracts/development/testing.md#independent-expectations Each pad's distance to the rail comes from the carton's own capsule collider; the pads are over 7 mm off it 80 ms before closure, nothing enters it by more than 1 mm, and contact is within 3 mm at closure.
 */
describe("handling side handle rails", () => {
  test("closes the pads onto either carton rail without entering it on the way in", () => {
    const { body } = FamilyCaseKit.body("m-average");
    const model = requireArchetypeFixture(AutoMovieArchetypeBox.create({
      width: 0.43,
      height: 0.33,
      depth: 0.36,
      sideHandles: true,
    }));
    const rails = model
      .shapes()
      .filter(({ id }) => id === "left-handle" || id === "right-handle");
    assert.equal(rails.length, 2);
    const prop = AutoMovieMotionHumanObject.prop(
      "carton",
      model,
      { at: { x: 0, y: 0.9, z: 0.37 }, yaw: 0 },
      () => ({ at: { x: 0, y: 0.9, z: 0.37 }, yaw: 0 }),
    );
    for (const [actor, hand, site, sign, wait] of [
      ["first", "left", "right", -1, 0.4],
      ["second", "right", "left", 1, 1.18],
    ] as const) {
      const rail = rails.find(
        ({ transform }) => Math.sign(transform.position.x) === sign,
      )!;
      assert.ok(rail.kind === "capsule");
      const film = new AutoMovieMotionHumanPerformance({
        seed: "joint-approach-by-role",
        performers: [
          {
            subject: actor,
            body,
            at: { x: sign * 0.57, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [prop],
        composition: AutoMovieMotionHumanChain.subject(actor)
          .play({
            name: "stand",
            template: AutoMovieMotionHumanEveryday.stand,
            params: { hold: wait },
          })
          .play({
            name: "pickUp",
            template: AutoMovieMotionHumanHandling.pickUp,
            params: { prop: "carton", handle: site, hand, lift: 0 },
            anchor: "grasp",
          })
          .play({
            name: "stand",
            template: (context: IAutoMovieMotionHumanActionContext<{ hold: number }>) => {
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
                phases: [{ name: "hold", length: context.params.hold, fixed: true }],
              }));
              const base = AutoMovieMotionHumanBase.entered(context, { phases });
              return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
                phases,
                base: {
                  ...base,
                  tracks: base.tracks.filter((track) => {
                    if (track.type !== "joint") return true;
                    const channel = motionHumanChannel(track.bone);
                    return channel !== `${hand}Arm` && channel !== `${hand}Hand`;
                  }),
                  contacts: base.contacts.filter(({ part }) => part !== `${hand}Hand`),
                },
                parts: [],
              }));
            },
            params: { hold: 0.2 },
          }).node,
      });
      const closed: number = requireHumanValidation(film.time({ of: "grasp", event: "gripClosed" }));
      const centre: IAutoMovieVector3 = requireMotionValue(film.site("carton", site)(closed)).position;
      const gapOf = (point: IAutoMovieVector3): number =>
        Math.hypot(
          point.x - centre.x,
          point.y - centre.y,
          Math.max(0, Math.abs(point.z - centre.z) - rail.halfLength),
        ) - rail.radius;
      for (const pad of ["palm", "indexPad", "middlePad"] as const) {
        const frame = AutoMovieMotionHumanHandFrame.prepareAt(film, actor, hand, pad);
        const gap = (seconds: number): number => gapOf(frame(seconds).point);
        const title: string = `${site} ${pad}`;
        // The palm may reach the rail before the digits close on it.
        if (pad !== "palm")
          assert.ok(gap(closed - 0.08) > 0.007, `${title} approaches clear of the rail`);
        for (let i: number = 0; i <= 60; i++)
          assert.ok(gap(closed - (0.3 * i) / 60) > -0.001, `${title} never enters the rail on the way in`);
        assert.ok(Math.abs(gap(closed)) < 0.003, `${title} contacts material at closure`);
        assert.ok(Math.abs(gap(closed + 0.045)) < 0.004, `${title} remains at the rail during loading`);
      }
    }
  });
});
