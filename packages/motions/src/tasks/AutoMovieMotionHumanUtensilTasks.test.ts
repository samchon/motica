import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeWheelService } from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanPreparedInput,
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanGrip,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanUtensilTasks,
} from "../index";
import { ORIGIN } from "../internal/reference-frames/ORIGIN";
import { ZERO } from "../internal/reference-frames/ZERO";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { testAffordance } from "../internal/test/motions/testAffordance";

/**
 * Check the utensil action family's plan clocks, grip custody and refusals.
 *
 * Scenarios:
 *
 * 1. Scissors, chopsticks and a drill coordinate articulated drives and digits.
 * 2. Cutlery, lids, caps and a wrench keep the working and supporting grips.
 * 3. Sweeping, mopping and vacuuming keep their named grips through tool travel.
 */
describe("tasks utensil template plan", () => {
  const WORLD: IAutoMovieMotionFrameTargetWorld = {
    type: "world",
    transform: ORIGIN,
  };

  /**
   * Author the service sequence with physical custody passed between its named actions.
   *
   * @evidence contracts/development/testing.md#behavioral-verification The public service composition binds each intended motion directly.
   * @evidence contracts/development/testing.md#independent-expectations The wheel cannot be withdrawn before the lift or tightened before it has been refitted.
   */
  test("Wheel service schedules tool operation, lifting and wheel custody in order", () => {
    const stroke: AutoMovieMotionHumanUtensilTasks.IWheelStroke = {
      angle: 90, approachSeconds: 0.5, strokeSeconds: 0.75, returnSeconds: 0.5,
    };
    const chain: AutoMovieMotionHumanChain = AutoMovieMotionHumanUtensilTasks.serviceWheel(
      AutoMovieMotionHumanChain.subject("mechanic"),
      {
        wrench: {
          site: { type: "site", entity: "wrench", site: "drive" },
          grip: "grip",
          rest: { to: { x: 0.35, y: 0.2, z: -0.4 } },
        },
        fastener: { type: "site", entity: "fastener", site: "drive" },
        jack: { type: "site", entity: "jack", site: "handle" },
        hand: "right",
        kneel: { kind: "sitBack", hold: 0 },
        stations: {
          jack: {
            walk: { to: { x: 0.22, y: 0, z: 0.54 }, face: 205 },
            kneel: { kind: "both", hold: 0.2 },
          },
          wheel: { to: { x: 0.64, y: 0, z: 0 }, face: 270 },
        },
        loosen: { ...stroke, angle: -90, clearance: 0.05 },
        raise: stroke,
        lower: { ...stroke, angle: -90 },
        tighten: { ...stroke, clearance: 0.05 },
        wheel: {
          hub: { type: "site", entity: "hub", site: "mount" },
          wheel: { type: "site", entity: "wheel", site: "mount" },
          lead: "right",
          grip: "gripRight",
          support: "gripLeft",
          clearance: 0.2,
          braceSeconds: 0.9,
          extractSeconds: 0.7,
          holdSeconds: 0.25,
          installSeconds: 0.8,
          releaseSeconds: 0.5,
        },
      },
    );
    assert.ok(chain.node.type === "sequence");
    assert.deepEqual(chain.node.parts.map((part) => {
      assert.ok(part.type === "intent");
      assert.equal(part.intent.subject, "mechanic");
      return part.intent.capability;
    }), [
      "kneel", "pickUp", "turnFastener", "putDown",
      "getUp", "walk", "kneel", "crankJack",
      "getUp", "walk", "kneel", "takeFromCarrier", "reseatWheel",
      "getUp", "walk", "kneel", "crankJack",
      "getUp", "walk", "kneel", "pickUp", "turnFastener", "putDown",
    ]);
  });

  /**
   * Turn the separate receiver while the wrench is carried by the working hand.
   *
   * @evidence contracts/development/testing.md#behavioral-verification The public fastener template prepares the dynamic socket goal and never transfers the wrench's custody.
   * @evidence contracts/development/testing.md#independent-expectations The fastener advances by the authored quarter turn and holds its travel across the return.
   */
  test("The held wrench drives the separate fastener through an authored quarter turn", async () => {
    const { body, posture, rightFrame }: IUtensils = await utensils();
    const entry = motionActionContext(body, {}, { posture }).entry;
    const elbow: IAutoMovieResolvedBone = body.poseResolution
      .prepareBones(["rightLowerArm"])
      .map(entry.pose)[AutoMovieEngineBoneIndex.rightLowerArm]!;
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const axis: IAutoMovieQuaternion = AutoMovieEngineMath.rotationBetween(
      up,
      AutoMovieEngineVector3.subtract(rightFrame.position, elbow.worldPosition),
    );
    const driveInHand: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.inverse(rightFrame.rotation),
      axis,
    );
    const turn: (degrees: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle(up);
    const joint: IAutoMovieAffordance = testAffordance("turn", "crank", ZERO, ORIGIN.rotation, { travel: 180 });
    const drive: IAutoMovieAffordance = testAffordance("drive", "socket", ZERO, turn(-45), { rides: "turn" });
    const fastener: IAutoMovieMotionHumanProp = {
      subject: "fastener",
      frame: { position: rightFrame.position, rotation: axis },
      points: {},
      affordances: [joint, drive],
      articulate: (state) => ({
        affordances: [
          joint,
          { ...drive, frame: { ...drive.frame, rotation: turn((state.turn ?? 0) - 45) } },
        ],
      }),
    };
    const wrench: IAutoMovieMotionHumanProp = {
      subject: "wrench",
      frame: rightFrame,
      points: {},
      affordances: [testAffordance("drive", "socket", ZERO, driveInHand)],
    };
    const params: AutoMovieMotionHumanUtensilTasks.IFastenerTurn = {
      fastener: { type: "site", entity: fastener.subject, site: "drive" },
      wrench: { type: "site", entity: wrench.subject, site: "drive" },
      side: "right",
      angle: 90,
      clearance: 0,
      approachSeconds: 0.625,
      strokeSeconds: 0.75,
      returnSeconds: 0.625,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IFastenerTurn> =
      motionActionContext(body, params, {
        posture, props: [wrench, fastener], holds: { right: wrench.subject },
      });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(
      AutoMovieMotionHumanUtensilTasks.turnFastener(context),
    );
    assertEvents(plan, "turned", [["engaged", 0.625], ["turned", 1.375], ["returned", 2]]);
    assertGrip(plan, wrench.subject, "right");
    assert.equal(plan.drives.length, 1);
    assert.equal(plan.drives[0]!.prop, fastener.subject);
    assert.equal(plan.drives[0]!.articulation, "turn");
    assert.deepEqual(plan.drives[0]!.travel.times, [0.625, 1.375]);
    assert.deepEqual(plan.drives[0]!.travel.stops, [0, 90]);
    assertResultRefusal(
      () => AutoMovieMotionHumanUtensilTasks.turnFastener({
        ...context,
        params: { ...params, angle: 270 },
      }),
      "parameter",
      "angle",
    );
  });

  /**
   * The jack's actual handle drives its recorded lift without taking custody.
   *
   * @evidence contracts/development/testing.md#behavioral-verification The public crank template drives the stock jack by its material handle.
   * @evidence contracts/development/testing.md#independent-expectations A quarter turn advances one quarter of the jack's lift while the hand releases the handle at the return.
   */
  test("The jack handle advances its lift for the authored turn", async () => {
    const { body, posture, rightFrame }: IUtensils = await utensils();
    const jack: ReturnType<typeof AutoMovieArchetypeWheelService.createJack> =
      AutoMovieArchetypeWheelService.createJack();
    const props: AutoMovieMotionHumanUtensilTasks.IJackCrank = {
      handle: { type: "site", entity: "jack", site: "handle" },
      side: "right",
      angle: 90,
      approachSeconds: 0.75,
      strokeSeconds: 0.75,
      returnSeconds: 0.75,
    };
    const source: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "jack",
      jack,
      {
        at: AutoMovieEngineVector3.subtract(rightFrame.position, jack.affordance("handle").frame.translation),
        yaw: 0,
        fixed: true,
      },
    );
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanUtensilTasks.crankJack(
      motionActionContext(body, props, { posture, props: [source] }),
    ));
    assertEvents(plan, "turned", [["engaged", 0.75], ["turned", 1.5], ["returned", 2.25]]);
    assert.deepEqual(plan.holds, []);
    const driver = plan.drives.find(({ prop, articulation }) => prop === "jack" && articulation === "turn");
    assert.ok(driver !== undefined);
    assert.deepEqual(driver.travel.stops, [0, 90]);
    const posed = jack.articulate({ turn: 90 });
    assert.equal(posed.success, true);
    const lifted: number = posed.value.affordance("saddle").frame.translation.y;
    const rested: number = jack.affordance("saddle").frame.translation.y;
    assert.ok(nclose(lifted - rested, 0.02));
  });

  /**
   * Keep the secondary grasp through withdrawal and return to the same hub.
   *
   * @evidence contracts/development/testing.md#behavioral-verification The public reseat template ends the two hand contacts at its mount cue.
   * @evidence contracts/development/testing.md#independent-expectations The wheel's identity and socket name are carried into the mount and the entered hand consumes the authored durations.
   */
  test("Both wheel grips release when the wheel returns to the hub", async () => {
    const { body, posture, rightFrame }: IUtensils = await utensils();
    const entry = motionActionContext(body, {}, { posture }).entry;
    const left: IAutoMovieVector3 =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "left", "grip")(entry.pose).point;
    const local: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareLocalPoint(rightFrame)(left);
    const mount: IAutoMovieAffordance = testAffordance("mount", "socket", ZERO);
    const handleLength: number = 0.12;
    const handleRadius: number = 0.0175;
    const wheel: IAutoMovieMotionHumanProp = {
      subject: "wheel",
      frame: rightFrame,
      points: {},
      affordances: [
        mount,
        testAffordance("gripLeft", "handle", local, ORIGIN.rotation, {
          aperture: 2 * handleRadius, length: handleLength, grip: "power", symmetry: "round",
        }),
      ],
      shapes: [{
        id: "gripLeft",
        kind: "capsule",
        material: "solid",
        radius: handleRadius,
        halfLength: handleLength / 2 - handleRadius,
        transform: {
          position: local,
          rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(-90),
        },
      }],
    };
    const hub: IAutoMovieMotionHumanProp = {
      subject: "hub",
      frame: rightFrame,
      points: {},
      affordances: [mount],
    };
    const props: AutoMovieMotionHumanUtensilTasks.IWheelReseat = {
      hub: { type: "site", entity: hub.subject, site: "mount" },
      wheel: { type: "site", entity: wheel.subject, site: "mount" },
      lead: "right",
      support: "gripLeft",
      clearance: 0.012,
      braceSeconds: 0.5,
      extractSeconds: 0.5,
      holdSeconds: 0.25,
      installSeconds: 0.5,
      releaseSeconds: 0.5,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IWheelReseat> =
      motionActionContext(body, props, { posture, props: [hub, wheel], holds: { right: wheel.subject } });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(
      AutoMovieMotionHumanUtensilTasks.reseatWheel(context),
    );
    assertEvents(plan, "mounted", [["supported", 0.5], ["removed", 1], ["mounted", 1.75], ["handsClear", 2.25]]);
    for (const hand of ["leftHand", "rightHand"] as const)
      assert.ok(plan.contacts.some(({ part, support, end }) =>
        part === hand && support.kind === "prop" && support.subject === wheel.subject &&
        nclose(end * plan.end, 1.75),
      ), hand);
    assert.deepEqual(plan.mounts, [{ prop: wheel.subject, onto: hub.subject, point: "mount", start: 1.75 / 2.25 }]);
    assertResultRefusal(
      () => AutoMovieMotionHumanUtensilTasks.reseatWheel({
        ...context,
        params: { ...props, hub: props.wheel },
      }),
      "parameter",
      "hub.entity",
    );
  });

  /**
   * Preserve the spoon's grip and transfer the portion at the authored cue.
   *
   * @evidence contracts/development/testing.md#behavioral-verification The public scoop uses held entry custody and refuses a loading phase with no time.
   * @evidence contracts/development/testing.md#independent-expectations The fixture's 0.25 s loading and 0.5 s lift give fixed cue times independent of its arm fit.
   */
  test("Scoop transfers food at the loading cue and keeps the entered grip", async () => {
    const { body, posture, right, rightFrame }: IUtensils = await utensils();
    const food: IAutoMovieMotionHumanProp = { subject: "food", frame: rightFrame, points: {} };
    const course: AutoMovieMotionHumanUtensilTasks.IScoop = {
      spoon: right.subject,
      side: "right",
      frame: { type: "world", transform: rightFrame },
      ready: ORIGIN,
      loaded: { ...ORIGIN, position: { x: 0, y: 0, z: 0.005 } },
      lifted: { ...ORIGIN, position: { x: 0, y: 0.005, z: 0.005 } },
      food: { prop: food.subject, point: "tip" },
      scoopSeconds: 0.25,
      liftSeconds: 0.5,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IScoop> =
      motionActionContext(body, course, {
        posture,
        props: [right, food],
        holds: { right: right.subject },
      });
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanUtensilTasks.scoop(context));
    assertEvents(plan, "scooped", [["loading", 0], ["scooped", 0.25], ["lifted", 0.75]]);
    assertGrip(plan, right.subject, "right");
    assert.deepEqual(plan.mounts, [{
      prop: food.subject,
      onto: right.subject,
      point: "tip",
      start: 1 / 3,
    }]);
    assert.deepEqual(plan.interrupts.handToFace?.[0]?.window, { start: 1, end: 1 });
    assert.ok(plan.interrupts.handToFace?.[0]?.keep?.includes("grip"));
    assertResultRefusal(
      () => AutoMovieMotionHumanUtensilTasks.scoop({
        ...context,
        params: { ...course, scoopSeconds: 0 },
      }),
      "parameter",
      "scoopSeconds",
    );
    assertResultRefusal(
      () => AutoMovieMotionHumanUtensilTasks.scoop({
        ...context,
        params: { ...course, food: { prop: food.subject, point: "missing" } },
      }),
      "affordance",
      "point",
    );
  });

  /**
   * The scissors, chopsticks and drill use different cues on their drive clocks.
   *
   * Scenarios:
   * 1. The scissor hinge returns at the snip, and chopsticks dwell at closure.
   * 2. The drill keeps the trigger pressed across the feed and withdrawal.
   * 3. A zero dwell is admitted. Grip, ordered seconds and a moving pad site
   *    are required.
   *
   */
  async function checkArticulatedTools(): Promise<void> {
    const { body, posture, right, rightFrame, left }: IUtensils = await utensils();
    const entered: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture,
        holds: { right: right.subject, left: left.subject },
        props: [right, left],
      },
    );
    const snip: AutoMovieMotionHumanUtensilTasks.ISnip = {
      scissors: right.subject,
      side: "right",
      thumbRing: "thumbRing",
      openSeconds: 0.25,
      dwellSeconds: 0.125,
      closeSeconds: 0.375,
    };
    const chopsticks: AutoMovieMotionHumanUtensilTasks.IPinchChopsticks = {
      chopsticks: right.subject,
      side: "right",
      indexSite: "indexPad",
      pinchSeconds: 0.25,
      dwellSeconds: 0.25,
      openSeconds: 0.375,
    };
    const drill: AutoMovieMotionHumanUtensilTasks.IDrill = {
      drill: right.subject,
      side: "right",
      trigger: "triggerPad",
      bit: "tip",
      work: { type: "world", transform: rightFrame },
      ready: ZERO,
      depth: { x: 0, y: 0, z: 0.012 },
      squeezeSeconds: 0.25,
      feedSeconds: 0.375,
      withdrawSeconds: 0.25,
      releaseSeconds: 0.125,
    };
    const rows: readonly IDriveExpectation[] = [
      {
        plan: requireMotionValue(AutoMovieMotionHumanUtensilTasks.snip({ ...entered, params: snip })),
        family: "snip",
        decisive: "snipped",
        events: [
          ["opened", 0.25],
          ["closing", 0.375],
          ["snipped", 0.75],
        ],
        articulation: "scissorHinge",
        keys: [0, 0.25, 0.375, 0.75],
        digit: "rightThumb",
      },
      {
        plan: requireMotionValue(AutoMovieMotionHumanUtensilTasks.pinchChopsticks({
          ...entered,
          params: chopsticks,
        })),
        family: "pinchChopsticks",
        decisive: "pinched",
        events: [
          ["pinched", 0.25],
          ["opening", 0.5],
        ],
        articulation: "chopstickHinge",
        keys: [0, 0.25, 0.5, 0.875],
        digit: "rightIndex",
      },
      {
        plan: requireMotionValue(AutoMovieMotionHumanUtensilTasks.drill({
          ...entered,
          params: drill,
        })),
        family: "drill",
        decisive: "fed",
        events: [
          ["feed", 0.25],
          ["fed", 0.625],
          ["withdrawn", 0.875],
        ],
        articulation: "triggerSlider",
        keys: [0, 0.25, 0.875, 1],
        digit: "rightIndex",
      },
    ];
    for (const row of rows) {
      assertEvents(row.plan, row.decisive, row.events);
      assert.deepEqual(row.plan.family, row.family, `${row.family} family`);
      assert.ok(row.plan.drives.length === 1 &&
          row.plan.drives.some(({ prop, articulation, travel }) =>
            prop === right.subject && articulation === row.articulation &&
            sameTimes(travel.times, row.keys)) &&
          row.plan.tracks.some((track) =>
            track.type === "joint" && track.bone.startsWith(row.digit) &&
            sameTimes(track.angles.times, row.keys)) &&
          nclose(row.plan.end, row.keys[row.keys.length - 1]!, 1e-12), `${row.family} drives its joint and keys its working digit on the same clock`);
      assertGrip(row.plan, right.subject, "right");
      assertRepeat(row.plan, row.family);
    }
    const drillPlan: IAutoMovieMotionHumanPrepared = rows[2]!.plan;
    assert.ok(drillPlan.tracks.some((track) =>
        track.type === "limb" && track.limb === "rightArm" &&
        nclose(track.start, 0.25, 1e-12) && nclose(track.end, 0.875, 1e-12)) &&
        drillPlan.inputs.some(({ name, target }) =>
          name === "trace.right" && target.type === "world"), "the feed arm reads the work frame only during the full trigger hold");
    const immediate: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanUtensilTasks.snip({
        ...entered,
        params: { ...snip, dwellSeconds: 0 },
      }));
    assertEvents(immediate, "snipped", [
      ["opened", 0.25],
      ["closing", 0.25],
      ["snipped", 0.625],
    ]);
    assert.ok(sameTimes(immediate.drives[0]!.travel.times, [0, 0.25, 0.625]), "an immediate close shares one drive key with the opening");
    assertResultRefusal(
      () =>
        AutoMovieMotionHumanUtensilTasks.snip({
          ...entered,
          params: { ...snip, side: "left" },
        }),
      "affordance",
      "prop",
    );
    assertResultRefusal(
      () =>
        AutoMovieMotionHumanUtensilTasks.pinchChopsticks({
          ...entered,
          params: { ...chopsticks, indexSite: "tip" },
        }),
      "affordance",
      "by.site",
    );
    for (const [change, kind, path, drives] of [
      [{ side: "left" }, "affordance", "prop", 0],
      [{ squeezeSeconds: 0 }, "parameter", "at", 0],
      [{ depth: drill.ready }, "parameter", "path.points[1]", 1],
    ] as const) {
      const refused: ReturnType<typeof AutoMovieMotionHumanUtensilTasks.drill> = AutoMovieMotionHumanUtensilTasks.drill({
        ...entered,
        params: { ...drill, ...change },
      });
      const finding: IAutoMovieMotionError = readMotionFinding(refused);
      assert.deepEqual([finding.kind, finding.path], [kind, path]);
      assert.ok(refused.value !== null);
      assert.equal(refused.value.drives.length, drives);
      assert.ok(!refused.value.inputs.some(({ name }: IAutoMovieMotionHumanPreparedInput): boolean => name === "trace.right"));
      assert.ok(!refused.value.events.some(({ name }: IAutoMovieMotionEvent): boolean => name === "fed"));
      if (kind === "parameter") assertGrip(refused.value, right.subject, "right");
    }
  }

  /**
   * Cutlery, closures and a wrench distinguish the working arm from its support.
   *
   * Scenarios:
   * 1. The knife traces while the fork stays in its entry grip.
   * 2. The lid and screw cap turn before each clears its vessel.
   * 3. The wrench throw leaves its grip and a missing working grip is refused.
   *
   */
  async function checkRigidTools(): Promise<void> {
    const { body, posture, right, rightFrame, left }: IUtensils = await utensils();
    const entered: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture,
        holds: { right: right.subject, left: left.subject },
        props: [right, left],
      },
    );
    const frame: IAutoMovieMotionFrameTargetWorld = {
      type: "world",
      transform: rightFrame,
    };
    const turned: IAutoMovieRigidTransform = {
      position: ZERO,
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
        4,
      ),
    };
    const closure: AutoMovieMotionHumanUtensilTasks.IClosureCourse = {
      side: "right",
      steady: "left",
      frame,
      loosened: turned,
      lifted: { ...turned, position: { x: 0, y: 0.018, z: 0 } },
      turnSeconds: 0.5,
      liftSeconds: 0.25,
    };
    const cutlery: AutoMovieMotionHumanUtensilTasks.ICutWithKnifeAndFork = {
      knife: right.subject,
      knifeSide: "right",
      blade: "tip",
      fork: left.subject,
      forkSide: "left",
      course: frame,
      path: {
        type: "polyline",
        points: [ZERO, { x: 0, y: -0.008, z: 0.015 }],
      },
      seconds: 0.625,
    };
    const wrench: AutoMovieMotionHumanUtensilTasks.IWrenchTurn = {
      wrench: right.subject,
      side: "right",
      frame,
      via: turned,
      turned: {
        ...turned,
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
          8,
        ),
      },
      firstSeconds: 0.25,
      finishSeconds: 0.25,
    };
    const rows: readonly IRigidExpectation[] = [
      {
        plan: requireMotionValue(AutoMovieMotionHumanUtensilTasks.cutWithKnifeAndFork({
          ...entered,
          params: cutlery,
        })),
        family: "cutWithKnifeAndFork",
        decisive: "cutEnd",
        events: [
          ["cutStart", 0],
          ["cutEnd", 0.625],
        ],
        end: 0.625,
        steady: true,
      },
      {
        plan: requireMotionValue(AutoMovieMotionHumanUtensilTasks.openJar({
          ...entered,
          params: { ...closure, jar: left.subject, lid: right.subject },
        })),
        family: "openJar",
        decisive: "opened",
        events: [
          ["loosened", 0.5],
          ["opened", 0.75],
        ],
        end: 0.75,
        steady: true,
      },
      {
        plan: requireMotionValue(AutoMovieMotionHumanUtensilTasks.openBottle({
          ...entered,
          params: {
            ...closure,
            bottle: left.subject,
            cap: right.subject,
            turnSeconds: 0.375,
          },
        })),
        family: "openBottle",
        decisive: "opened",
        events: [
          ["loosened", 0.375],
          ["opened", 0.625],
        ],
        end: 0.625,
        steady: true,
      },
      {
        plan: requireMotionValue(AutoMovieMotionHumanUtensilTasks.wrenchTurn({
          ...entered,
          params: wrench,
        })),
        family: "wrenchTurn",
        decisive: "turned",
        events: [["turned", 0.5]],
        end: 0.5,
        steady: false,
      },
    ];
    for (const row of rows) {
      assertEvents(row.plan, row.decisive, row.events);
      assert.deepEqual(row.plan.family, row.family, `${row.family} family`);
      assert.ok(nclose(row.plan.end, row.end, 1e-12) &&
          row.plan.tracks.some((track) => track.type === "limb" && track.limb === "rightArm") &&
          row.plan.tracks.every((track) => track.type !== "limb" || track.limb !== "leftArm"), `${row.family} moves the working arm on the authored clock`);
      assertGrip(row.plan, right.subject, "right");
      if (row.steady) assertGrip(row.plan, left.subject, "left");
    }
    assertRepeat(rows[0]!.plan, "cutWithKnifeAndFork");
    const unsupported: ReturnType<typeof AutoMovieMotionHumanUtensilTasks.cutWithKnifeAndFork> = AutoMovieMotionHumanUtensilTasks.cutWithKnifeAndFork({
      ...entered,
      params: { ...cutlery, forkSide: "right" },
    });
    const missingFork: IAutoMovieMotionError = readMotionFinding(unsupported);
    assert.deepEqual([missingFork.kind, missingFork.path], ["affordance", "prop"]);
    assert.ok(unsupported.value !== null);
    assertGrip(unsupported.value, right.subject, "right");
    assert.ok(!unsupported.value.inputs.some(({ name }: IAutoMovieMotionHumanPreparedInput): boolean => name === "trace.right"));
    assert.ok(!unsupported.value.events.some(({ name }: IAutoMovieMotionEvent): boolean => name === "cutEnd"));
    assertResultRefusal(
      () =>
        AutoMovieMotionHumanUtensilTasks.openBottle({
          ...entered,
          params: { ...closure, bottle: left.subject, cap: "unheld" },
        }),
      "affordance",
      "prop",
    );
  }

  /**
   * Three cleaning passes each publish one tool course and its entered grips.
   *
   * Scenarios:
   * 1. The broom and mop each publish two grip contacts and a single prop course.
   * 2. One handle hand follows a vacuum head on the same entered stance.
   * 3. A missing shaft site refuses before work begins.
   *
   */
  async function checkCleaningTools(): Promise<void> {
    const { body, posture, rightFrame, leftFrame }: IUtensils = await utensils();
    const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
    const prop: IAutoMovieMotionHumanProp = {
      subject: "shaft",
      frame: ORIGIN,
      points: {},
      affordances: [
        testAffordance("leftGrip", "bar", ZERO, undefined, {
          aperture: 0.036,
          symmetry: "round",
        }),
        testAffordance("rightGrip", "bar", ZERO, undefined, {
          aperture: 0.036,
          symmetry: "round",
        }),
      ],
      shapes: [
        {
          id: "shaft",
          kind: "capsule",
          material: "steel",
          radius: 0.018,
          halfLength: 0.42,
          transform: {
            position: ZERO,
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(
              90,
            ),
          },
        },
      ],
    };
    const unheld: IAutoMovieMotionHumanActionContext =
      motionActionContext(body, {}, { posture, props: [prop] });
    const frames: Readonly<Record<AutoMovieHumanSide, IAutoMovieRigidTransform>> = {
      left: leftFrame,
      right: rightFrame,
    };
    const sites: IAutoMovieAffordance[] = sides.map((side): IAutoMovieAffordance => {
      const id: string = `${side}Grip`;
      const staged = requireMotionValue(requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(unheld, {
        side,
        target: { type: "site", entity: prop.subject, site: id },
      }))(0));
      return testAffordance(
        id,
        "bar",
        AutoMovieEngineRigidTransform.preparePoint(frames[side])(staged.goal.contact!),
        undefined,
        { aperture: 0.036, symmetry: "round" },
      );
    });
    const shared: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture,
        holds: { left: prop.subject, right: prop.subject },
        props: [{ ...prop, affordances: sites }],
      },
    );
    const floor: AutoMovieMotionHumanUtensilTasks.ITwoHandFloorStroke = {
      tool: prop.subject,
      frame: WORLD,
      ready: ORIGIN,
      far: { ...ORIGIN, position: { x: 0, y: 0, z: 0.005 } },
      recovered: ORIGIN,
      strokeSeconds: 0.5,
      recoverSeconds: 0.25,
      leftGrip: "leftGrip",
      rightGrip: "rightGrip",
    };
    const oneHand: IAutoMovieMotionHumanActionContext = {
      ...shared,
      entry: { ...shared.entry, holds: { right: prop.subject } },
    };
    const rows: readonly ICleaningExpectation[] = [
      {
        plan: requireMotionValue(AutoMovieMotionHumanUtensilTasks.sweep({ ...shared, params: floor })),
        family: "sweep",
        turn: "swept",
        grips: ["leftGrip", "rightGrip"],
      },
      {
        plan: requireMotionValue(AutoMovieMotionHumanUtensilTasks.mop({ ...shared, params: floor })),
        family: "mop",
        turn: "pushed",
        grips: ["leftGrip", "rightGrip"],
      },
      {
        plan: requireMotionValue(AutoMovieMotionHumanUtensilTasks.vacuum({
          ...oneHand,
          params: { ...floor, side: "right", grip: "rightGrip" },
        })),
        family: "vacuum",
        turn: "forward",
        grips: ["rightGrip"],
      },
    ];
    for (const row of rows) {
      assertEvents(row.plan, row.turn, [
        ["stroke", 0],
        [row.turn, 0.5],
        ["recovered", 0.75],
      ]);
      assert.deepEqual(row.plan.family, row.family, `${row.family} family`);
      const courses = row.plan.tracks.filter((track) => track.type === "prop");
      assert.ok(courses.length === 1 && courses[0]!.prop === prop.subject &&
          sameTimes(courses[0]!.position.times, [0, 0.5, 0.75]) &&
          sameTimes(courses[0]!.rotation.times, [0, 0.5, 0.75]), `${row.family} has one course with three keyed poses`);
      assert.deepEqual(row.plan.claims
          .filter(({ entity }) => entity === prop.subject)
          .map(({ site }) => site), row.grips, `${row.family} keeps the named tool sites`);
      assertGrip(row.plan, prop.subject, "right");
      if (row.grips.length === 2) assertGrip(row.plan, prop.subject, "left");
      assertRepeat(row.plan, row.family);
    }
    assertResultRefusal(
      () =>
        AutoMovieMotionHumanUtensilTasks.sweep({
          ...shared,
          params: { ...floor, leftGrip: "absent" },
        }),
      "affordance",
      "holders[0].site",
    );
  }

  /** A plan with its expected decisive mark and event seconds. */
  interface IPlanExpectation {
    plan: IAutoMovieMotionHumanPrepared;
    family: string;
    decisive: string;
    events: readonly (readonly [string, number])[];
  }

  /** An articulation and the digit that keys it. */
  interface IDriveExpectation extends IPlanExpectation {
    articulation: string;
    keys: readonly number[];
    digit: string;
  }

  /** An arm motion with an optional stationary grip on a second prop. */
  interface IRigidExpectation extends IPlanExpectation {
    end: number;
    steady: boolean;
  }

  /** A cleaning course with its middle cue and held sites. */
  interface ICleaningExpectation {
    plan: IAutoMovieMotionHumanPrepared;
    family: string;
    turn: string;
    grips: readonly string[];
  }

  /** Posed wrists and material props staged around an entered grip. */
  interface IUtensils {
    body: IAutoMovieMotionHumanBody;
    posture: IAutoMovieMotionHumanPosture;
    right: IAutoMovieMotionHumanProp;
    left: IAutoMovieMotionHumanProp;
    rightFrame: IAutoMovieRigidTransform;
    leftFrame: IAutoMovieRigidTransform;
  }

  /** Stage distinct hinge and slider pads at their entry points. */
  async function utensils(): Promise<IUtensils> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rest: IAutoMovieMotionHumanPosture = motionActionContext(
      body,
      {},
    ).entry.posture;
    const posture: IAutoMovieMotionHumanPosture = {
      ...rest,
      joints: {
        ...rest.joints,
        leftUpperArm: [35, 22, 0],
        leftLowerArm: [75, 0, 0],
        rightUpperArm: [35, 22, 0],
        rightLowerArm: [75, 0, 0],
      },
    };
    const { entry } = motionActionContext(body, {}, { posture });
    const bones = body.poseResolution
      .prepareBones(["leftHand", "rightHand"])
      .map(entry.pose);
    /** Read the staged wrist frame. */
    function wrist(side: AutoMovieHumanSide): IAutoMovieRigidTransform {
      const bone: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
      return { position: bone.worldPosition, rotation: bone.worldRotation };
    }
    const leftFrame: IAutoMovieRigidTransform = wrist("left");
    const rightFrame: IAutoMovieRigidTransform = wrist("right");
    const local: (point: IAutoMovieVector3) => IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.prepareLocalPoint(rightFrame);
    const thumb: IAutoMovieVector3 = local(
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "thumbPad")(entry.pose).point,
    );
    const index: IAutoMovieVector3 = local(
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "indexPad")(entry.pose).point,
    );
    const right: IAutoMovieMotionHumanProp = {
      subject: "rightTool",
      frame: rightFrame,
      points: { tip: { point: ZERO, normal: { x: 0, y: 1, z: 0 } } },
      affordances: [
        testAffordance("tip", "socket", ZERO),
        testAffordance(
          "scissorHinge",
          "hinge",
          { ...thumb, z: thumb.z + 0.012 },
          undefined,
          { travel: 12 },
        ),
        testAffordance("thumbRing", "handle", thumb, undefined, {
          rides: "scissorHinge",
        }),
        testAffordance(
          "chopstickHinge",
          "hinge",
          { ...index, z: index.z + 0.012 },
          undefined,
          { travel: 8 },
        ),
        testAffordance("indexPad", "surface", index, undefined, {
          rides: "chopstickHinge",
        }),
        testAffordance("triggerSlider", "slider", index, undefined, {
          travel: 0.002,
        }),
        testAffordance("triggerPad", "button", index, undefined, {
          rides: "triggerSlider",
        }),
      ],
    };
    const left: IAutoMovieMotionHumanProp = {
      subject: "leftTool",
      frame: leftFrame,
      points: {},
    };
    return { body, posture, right, left, rightFrame, leftFrame };
  }

  /** Check the named phase times in plan order. */
  function assertEvents(
    plan: IAutoMovieMotionHumanPrepared,
    decisive: string,
    expected: readonly (readonly [string, number])[],
  ): void {
    assert.deepEqual(plan.decisive, decisive, "decisive event");
    const names: readonly string[] = expected.map(([name]) => name);
    const actual = plan.events.filter(({ name }) => names.includes(name));
    assert.deepEqual(actual.map(({ name }) => name), names, "named events in order");
    assert.ok(sameTimes(
        actual.map(({ time }) => time),
        expected.map(([, seconds]) => seconds),
      ), "named events use the authored seconds");
  }

  /** Check each plan's exact key clock within one picosecond. */
  function sameTimes(actual: readonly number[], expected: readonly number[]): boolean {
    return actual.length === expected.length &&
      actual.every((value, i) => nclose(value, expected[i]!, 1e-12));
  }

  /** Check the named hand's contact and continuing hold. */
  function assertGrip(plan: IAutoMovieMotionHumanPrepared, prop: string, side: AutoMovieHumanSide): void {
    assert.ok(plan.contacts.some(({ part, kind, support, start, end }) =>
        part === `${side}Hand` && kind === "grip" && support.kind === "prop" &&
        support.subject === prop && nclose(start, 0, 1e-12) && nclose(end, 1, 1e-12)) &&
        plan.holds.some((hold) => hold.prop === prop && hold.side === side &&
          nclose(hold.start, 0, 1e-12)), `${side} holds ${prop} throughout the action`);
  }

  /** Check the end cut used by another pass of the same action. */
  function assertRepeat(plan: IAutoMovieMotionHumanPrepared, family: string): void {
    const cut = plan.interrupts[family]?.[0];
    assert.ok(cut?.window.start === 1 && cut.window.end === 1 && cut.keep?.includes("grip") === true, `${family} admits a repeat from its end with the tool still held`);
  }

  /** Check the public command's refusal rather than a failed fit. */
  function assertResultRefusal(
    read: () => Parameters<typeof readMotionFinding>[0],
    kind: IAutoMovieMotionError["kind"],
    axis: string,
  ): void {
    const finding: IAutoMovieMotionError = readMotionFinding(read());
    assert.deepEqual([finding.kind, finding.axis], [kind, axis], `refusal on ${axis}`);
  }

  test("Check the utensil action family's plan clocks, grip custody and refusals", async () => {
    await checkArticulatedTools();
    await checkRigidTools();
    await checkCleaningTools();
  });
});
