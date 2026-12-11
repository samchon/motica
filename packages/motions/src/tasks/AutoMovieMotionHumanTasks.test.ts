import type { IAutoMovieMotionFrameSample, IAutoMovieMotionHumanPreparedInput } from "@automovie/interface";
import assert from "node:assert/strict";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { describe, test } from "vitest";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanTasks,
} from "../index";
import { ZERO } from "../internal/reference-frames/ZERO";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

/**
 * Work and craft templates preserve their staged bases, contacts and cues.
 *
 * Scenarios:
 * 1. Painting, hoeing, bandaging, sewing and knitting direct the held tips.
 *    The feet keep their entry plants, and the hand that entered with the
 *    tool grips it through the act and holds it past the end.
 * 2. Brick placement releases after the bedding dwell. Two performers on
 *    one carry each retain their grip and publish one shared load track.
 * 3. An underbody reach preserves a lying base. The first-aid plans can
 *    place the rescuer's hands and read the other performer's press.
 * 4. Invalid timing, unavailable sites or custody, and unsuitable entries
 *    refuse beside their admitted counterparts.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the staged outcomes, published cues and adjacent refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public templates on in-memory props and poses, and samples a held roll through the public evaluator.
 * @evidence contracts/development/testing.md#independent-expectations The named lengths determine the cue seconds and release; the authored bandage point and holder order determine its endpoint and the one prop publisher.
 */
describe("tasks work craft plans", () => {
  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  const TIP: IAutoMovieVector3 = { x: 0.03, y: -0.015, z: 0.01 };

  const IDENTITY: IAutoMovieRigidTransform["rotation"] =
    AutoMovieEngineQuaternion.identity();

  async function workCraft(): Promise<void> {
    const { context, surface, leftFrame, point }: IToolFixture =
      await toolFixture();
    const second: IAutoMovieVector3 = { x: 0.015, y: -0.004, z: 0 };
    const third: IAutoMovieVector3 = { x: 0.015, y: -0.004, z: 0.015 };
    const fourth: IAutoMovieVector3 = { x: 0.015, y: 0.008, z: 0.025 };
    const digit = { type: "pose", digit: "middle", flexion: [8, 4, 2] } as const;
    const paint: AutoMovieMotionHumanTasks.IPaintStroke = {
      brush: "tool",
      tip: "tip",
      surface,
      path: {
        type: "polyline",
        points: [ZERO, { ...second, y: 0 }, { ...third, y: 0 }],
      },
      seconds: 1,
    };
    const hoe: AutoMovieMotionHumanTasks.IHoeBed = {
      hoe: "tool",
      blade: "tip",
      bed: surface,
      raised: ZERO,
      bite: second,
      pullEnd: third,
      lifted: fourth,
      lowerSeconds: 0.25,
      pullSeconds: 0.5,
      liftSeconds: 0.25,
    };
    const sew: AutoMovieMotionHumanTasks.ISewStitch = {
      needle: "tool",
      tip: "tip",
      fabric: surface,
      ready: ZERO,
      pierced: second,
      underFabric: { x: 0.015, y: -0.008, z: 0.008 },
      emerged: third,
      drawn: fourth,
      insertSeconds: 0.25,
      passSeconds: 0.25,
      emergeSeconds: 0.25,
      drawSeconds: 0.25,
      side: "right",
      digits: [{ time: "pierced", digits: [digit], event: "pinchAdjusted" }],
    };
    const local: (shotPoint: IAutoMovieVector3) => IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.prepareLocalPoint(leftFrame);
    /** Place a world offset from the working tip in the other needle's axes. */
    function loop(offset: IAutoMovieVector3): IAutoMovieVector3 {
      return local({
        x: point.x + offset.x,
        y: point.y + offset.y,
        z: point.z + offset.z,
      });
    }
    const knit: AutoMovieMotionHumanTasks.IKnitStitch = {
      needle: "tool",
      tip: "tip",
      restingNeedle: { type: "held", prop: "resting" },
      ready: loop(ZERO),
      inserted: loop(second),
      wrapped: loop(third),
      drawn: loop(fourth),
      slipped: loop({ x: 0.005, y: 0.01, z: 0.024 }),
      insertSeconds: 0.25,
      wrapSeconds: 0.25,
      drawSeconds: 0.25,
      slipSeconds: 0.25,
      side: "right",
      digits: [{ time: "wrapped", digits: [digit], event: "yarnGuided" }],
    };
    const bandage: AutoMovieMotionHumanTasks.IWrapBandage = {
      roll: "tool",
      site: "tip",
      limb: surface,
      path: { type: "polyline", points: [ZERO, second, fourth] },
      seconds: 1.25,
    };
    const wrapPlan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanTasks.wrapBandage({ ...context, params: bandage }));
    const paintPlan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanTasks.paintStroke({ ...context, params: paint }));
    const rows: readonly IStrokeExpectation[] = [
      {
        plan: paintPlan,
        name: "paint",
        decisive: "stroke",
        events: [["stroke", 0]],
        frame: paint.surface,
        digits: false,
      },
      {
        plan: requireMotionValue(AutoMovieMotionHumanTasks.hoeBed({ ...context, params: hoe })),
        name: "hoe",
        decisive: "bite",
        events: [
          ["bite", 0.25],
          ["pullEnd", 0.75],
          ["lifted", 1],
        ],
        frame: hoe.bed,
        digits: false,
      },
      {
        plan: wrapPlan,
        name: "bandage",
        decisive: "wrapped",
        events: [
          ["wrap", 0],
          ["wrapped", 1.25],
        ],
        frame: bandage.limb,
        digits: false,
      },
      {
        plan: requireMotionValue(AutoMovieMotionHumanTasks.sewStitch({ ...context, params: sew })),
        name: "sew",
        decisive: "pierced",
        events: [
          ["pierced", 0.25],
          ["underFabric", 0.5],
          ["emerged", 0.75],
          ["drawn", 1],
          ["pinchAdjusted", 0.25],
        ],
        frame: sew.fabric,
        digits: true,
      },
      {
        plan: requireMotionValue(AutoMovieMotionHumanTasks.knitStitch({ ...context, params: knit })),
        name: "knit",
        decisive: "drawn",
        events: [
          ["inserted", 0.25],
          ["wrapped", 0.5],
          ["drawn", 0.75],
          ["slipped", 1],
          ["yarnGuided", 0.5],
        ],
        frame: knit.restingNeedle,
        digits: true,
      },
    ];
    for (const row of rows) {
      assert.deepEqual(row.plan.decisive, row.decisive, `${row.name} decisive event`);
      for (const [event, seconds] of row.events)
        assertEvent(row.plan, event, seconds);
      assert.ok(row.plan.inputs.some(({ name, target }) =>
          name === "trace.right" && target.type === row.frame.type) &&
        row.plan.tracks.some((track) =>
          track.type === "limb" && track.limb === "rightArm" &&
          nclose(track.start, 0, 1e-12) && nclose(track.end, row.plan.end, 1e-12)), `${row.name} traces the held tool in the intended frame for the full slot`);
      // The feet keep their entry plants, and the hand that entered holding
      // the tool keeps its grip through the act and holds it past the end.
      const whole = ({ start, end }: { start: number; end: number }): boolean =>
        nclose(start, 0, 1e-12) && nclose(end, 1, 1e-12);
      const held = (side: "left" | "right", prop: string): boolean =>
        context.entry.holds[side] === prop;
      const plants = row.plan.contacts.filter(({ kind }) => kind === "plant");
      const grips = row.plan.contacts.filter(({ kind }) => kind !== "plant");
      assert.ok(plants.length === 2 && plants.every(whole) &&
        grips.length > 0 && grips.every((grip) =>
          grip.kind === "grip" && whole(grip) && grip.support.kind === "prop" &&
          (grip.part === "leftHand" || grip.part === "rightHand") &&
          held(grip.part === "leftHand" ? "left" : "right", grip.support.subject)) &&
        row.plan.holds.every(({ side, prop, start }) => held(side, prop) && nclose(start, 0, 1e-12)) &&
        row.plan.launches.length === 0, `${row.name} preserves entry supports, keeps the entering tool in hand and adds no custody changes`);
      assert.deepEqual(row.plan.defaults.some(({ key }) => key === "contact.touch"), row.digits, `${row.name} selects the keyed digit part only for textile work`);
    }
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(context.body, wrapPlan);
    const inputs: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] =
      wrapPlan.inputs.map(({ target }: IAutoMovieMotionHumanPreparedInput): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =>
        AutoMovieMotionHumanFrame.prepareSample(context, { target }),
      );
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(context.body);
    const readWrist: ReturnType<typeof context.body.poseResolution.prepareBones> =
      context.body.poseResolution.prepareBones(["rightHand"]);
    const heldInWrist: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareRelative(wristAt(context.entry.posture))(
        context.prop(bandage.roll).frame(context.offset),
      );
    const rollTip: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(heldInWrist)(TIP);
    function wristAt(posture: IAutoMovieMotionHumanPosture): IAutoMovieRigidTransform {
      const wrist: IAutoMovieResolvedBone =
        readWrist.map(display(posture))[AutoMovieEngineBoneIndex.rightHand]!;
      return { position: wrist.worldPosition, rotation: wrist.worldRotation };
    }
    function showAt(t: number): IAutoMovieRigidTransform {
      return wristAt(
        read(
          t,
          inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(t))),
          undefined,
          context.entry.posture,
        ),
      );
    }
    const wrapped: IAutoMovieRigidTransform = showAt(1.25);
    const actualTip: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(wrapped)(
      rollTip,
    );
    assert.ok(vclose(
        actualTip,
        {
          x: point.x + 0.015,
          y: point.y + 0.008,
          z: point.z + 0.025,
        },
        AutoMovieEngineFilmTolerance.SITE,
      ), "the final wrap point is on the authored limb mark");
    const mid: IAutoMovieRigidTransform = showAt(0.61);
    showAt(0.14);
    const replay: IAutoMovieRigidTransform = showAt(0.61);
    assert.ok(vclose(mid.position, replay.position) && qclose(mid.rotation, replay.rotation), "out-of-order bandage reads replay the same wrist pose");
    const repeat = paintPlan.interrupts.paintStroke?.[0];
    assert.ok(repeat?.window.start === 1 && repeat.window.end === 1 &&
      repeat.keep?.includes("grip") === true, "the paint cut opens at the end and carries the grip");
    assert.deepEqual(resultRefusal((): ReturnType<typeof AutoMovieMotionHumanTasks.paintStroke> =>
        AutoMovieMotionHumanTasks.paintStroke({
          ...context,
          params: { ...paint, brush: "unheld" },
        }),
      ), ["affordance", "effector.prop"], "an unheld brush refuses");
    assert.deepEqual(resultRefusal((): ReturnType<typeof AutoMovieMotionHumanTasks.wrapBandage> =>
        AutoMovieMotionHumanTasks.wrapBandage({
          ...context,
          params: { ...bandage, site: "absent" },
        }),
      ), ["affordance", "effector.site"], "an unavailable roll site refuses");
    assert.deepEqual(resultRefusal((): ReturnType<typeof AutoMovieMotionHumanTasks.hoeBed> =>
        AutoMovieMotionHumanTasks.hoeBed({
          ...context,
          params: { ...hoe, pullSeconds: 0 },
        }),
      ), ["parameter", "ratios"], "a zero-length pull would place two waypoints at one instant");
    assert.deepEqual(resultRefusal((): ReturnType<typeof AutoMovieMotionHumanTasks.sewStitch> =>
        AutoMovieMotionHumanTasks.sewStitch({
          ...context,
          params: { ...sew, digits: [sew.digits[0]!, sew.digits[0]!] },
        }),
      ), ["parameter", "keys[1].time"], "repeated digit key times refuse on the stitch clock");
  }

  /**
   * Brick placement schedules a bedding dwell before releasing the held prop.
   *
   * Scenarios:
   * 1. The brick reaches the course at 0.5 s and is released at 0.75 s.
   * 2. The chosen hand's custody window ends at release.
   * 3. A different holding hand cannot place the brick.
   */
  async function brick(): Promise<void> {
    const { context, surface }: IToolFixture = await toolFixture();
    const params: AutoMovieMotionHumanTasks.ISetBrick = {
      brick: "tool",
      side: "right",
      beddingSite: "tip",
      course: surface,
      approachSeconds: 0.5,
      bedSeconds: 0.25,
      withdrawSeconds: 0.25,
    };
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanTasks.setBrick({ ...context, params }));
    assertEvent(plan, "bedded", 0.5);
    assertEvent(plan, "released", 0.75);
    assert.deepEqual(plan.decisive, "bedded", "bedding is decisive");
    assert.ok(plan.contacts.some(({ part, kind, support, start, end }) =>
        part === "rightHand" && kind === "grip" && support.kind === "prop" &&
        support.subject === params.brick && nclose(start, 0, 1e-12) &&
        nclose(end, 0.75, 1e-12)), "the laying hand releases the named brick at the end of the dwell");
    assert.deepEqual(resultRefusal((): ReturnType<typeof AutoMovieMotionHumanTasks.setBrick> =>
        AutoMovieMotionHumanTasks.setBrick({
          ...context,
          params: { ...params, side: "left" },
        }),
      ), ["affordance", "prop"], "the other hand lacks custody");
  }

  /** Verify two independent role plans share the same rigid load course. */
  async function carry(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const separation: number = 0.68;
    const shoulder: number = body.measure.shoulderHalfWidth;
    const gripRadius: number = 0.018;
    const alongPlank: IAutoMovieRigidTransform["rotation"] =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90);
    const departure: IAutoMovieRigidTransform = {
      position: {
        x: 0,
        y: (body.measure.waistHeight + body.measure.shoulderHeight) / 2,
        z: 0.36,
      },
      rotation: IDENTITY,
    };
    const handles: readonly IAutoMovieAffordance[] = [
      {
        id: "front",
        kind: "bar",
        aperture: 2 * gripRadius,
        symmetry: "round",
        extent: null,
        frame: {
          translation: { x: shoulder, y: 0, z: 0 },
          rotation: { x: 0, y: 1, z: 0, w: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
      },
      {
        id: "rear",
        kind: "bar",
        aperture: 2 * gripRadius,
        symmetry: "round",
        extent: null,
        frame: {
          translation: { x: separation - shoulder, y: 0, z: 0 },
          rotation: IDENTITY,
          scale: { x: 1, y: 1, z: 1 },
        },
      },
    ];
    const load: IAutoMovieMotionHumanProp = {
      subject: "plank",
      frame: departure,
      points: {},
      affordances: handles,
      shapes: handles.map(({ id, frame }) => ({
        id,
        kind: "capsule",
        material: "wood",
        radius: gripRadius,
        halfLength: 0.055,
        transform: {
          position: frame.translation,
          rotation: alongPlank,
        },
      })),
    };
    const params: AutoMovieMotionHumanTasks.ICarryWorkLoad = {
      load: load.subject,
      frame: { type: "world", transform: { position: ZERO, rotation: IDENTITY } },
      departure,
      arrival: { ...departure, position: { ...departure.position, z: 0.395 } },
      holders: [
        { subject: "front", side: "left", site: "front", start: "start" },
        { subject: "rear", side: "right", site: "rear", start: "start" },
      ],
      travelSeconds: 1.2,
      settleSeconds: 0.3,
    };
    const front: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTasks.ICarryWorkLoad> =
      motionActionContext(body, params, { subject: "front", props: [load] });
    const rear: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTasks.ICarryWorkLoad> =
      motionActionContext(body, params, {
        subject: "rear",
        props: [load],
        at: { x: separation, y: 0, z: 0 },
      });
    const writer: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanTasks.carryWorkLoad(
      front,
    ));
    const follower: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanTasks.carryWorkLoad(
      rear,
    ));
    for (const [plan, side] of [
      [writer, "left"],
      [follower, "right"],
    ] as const) {
      assertEvent(plan, "carry", 0);
      assertEvent(plan, "carried", 1.2);
      assert.deepEqual(plan.decisive, "carried", "the arrival is decisive");
      assert.ok(nclose(plan.end, 1.5, 1e-12) &&
        plan.contacts.some(({ part, kind, start, end, support }) =>
          part === `${side}Hand` && kind === "grip" && start === 0 && end === 1 &&
          support.kind === "prop" && support.subject === "plank") &&
        plan.holds.some((hold) => hold.side === side && hold.prop === "plank"), `the ${side} grip lasts through the 0.3 s settle and into the next action`);
    }
    assert.deepEqual([writer, follower].map((plan) =>
        plan.tracks.filter((track) => track.type === "prop" && track.prop === load.subject).length), [1, 0], "only the first carrier publishes the load track");
    const walking: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanTasks.carryWorkLoad(
      {
        ...front,
        params: {
          ...params,
          arrival: { ...departure, position: { ...departure.position, z: 0.58 } },
          route: {
            target: {
              type: "world",
              transform: { position: { x: 0, y: 0, z: 0.22 }, rotation: IDENTITY },
            },
            pace: "slow",
          },
          travelSeconds: 2.5,
        },
      },
    ));
    assertEvent(walking, "carried", 2.5);
    assert.ok(walking.events.some(
        ({ name, time }) => name === "lastFootfall" && time > 0 && time <= 2.5,
      ), "a carrier given a floor route takes a step before the shared arrival");
    assert.deepEqual(resultRefusal((): ReturnType<typeof AutoMovieMotionHumanTasks.carryWorkLoad> =>
        AutoMovieMotionHumanTasks.carryWorkLoad({
          ...rear,
          params: {
            ...params,
            holders: [
              params.holders[0]!,
              { ...params.holders[1]!, site: "missing" },
            ],
          },
        }),
      ), ["affordance", "holders[1].site"], "the carry refuses an unavailable site on the rear role");
    assert.deepEqual(resultRefusal((): ReturnType<typeof AutoMovieMotionHumanTasks.carryWorkLoad> =>
        AutoMovieMotionHumanTasks.carryWorkLoad({
          ...front,
          params: { ...params, travelSeconds: 0 },
        }),
      ), ["parameter", "path[1].time"], "the carry refuses when the load has no time between its two poses");
  }

  /** The underbody reach preserves the entry support and uses the free arm. */
  async function underneath(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const posture: IAutoMovieMotionHumanPosture = {
      ...entry.entry.posture,
      ...AutoMovieMotionHumanPose.lying({ yaw: 0, turn: 0 }),
      root: { x: 0, y: 0.24, z: 0 },
      joints: AutoMovieMotionHumanPose.LYING.supine,
      limbs: {},
    };
    const lying: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture,
        base: { kind: "lying" },
        supports: [{ part: "back", kind: "lie", support: { kind: "ground" } }],
      },
    );
    const shoulder: IAutoMovieResolvedBone = body.poseResolution
      .prepareBones(["rightUpperArm"])
      .map(lying.entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!;
    const params: AutoMovieMotionHumanTasks.IWorkUnderCar = {
      side: "right",
      target: {
        type: "world",
        transform: {
          position: {
            x: shoulder.worldPosition.x - 0.02,
            y: shoulder.worldPosition.y + 0.37,
            z: shoulder.worldPosition.z + 0.12,
          },
          rotation: { x: 1, y: 0, z: 0, w: 0 },
        },
      },
      approachSeconds: 0.8,
      holdSeconds: 0.3,
      withdrawSeconds: 0.8,
    };
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanTasks.workUnderCar({ ...lying, params }));
    assertEvent(plan, "contact", 0.8);
    assertEvent(plan, "withdraw", 1.1);
    assert.deepEqual(plan.decisive, "contact", "the inspection contact is decisive");
    assert.ok(plan.tracks.some((track) => track.type === "limb" && track.limb === "rightArm") &&
      plan.tracks.every((track) => track.type !== "limb" || track.limb !== "leftArm") &&
      plan.contacts.some(({ part, start, end }) => part === "back" && start === 0 && end === 1), "only the working arm reaches and the back stays supported");
    assert.deepEqual(resultRefusal((): ReturnType<typeof AutoMovieMotionHumanTasks.workUnderCar> => AutoMovieMotionHumanTasks.workUnderCar({ ...entry, params })), ["base", "base"], "the work requires a lying entry");
    assert.deepEqual(resultRefusal((): ReturnType<typeof AutoMovieMotionHumanTasks.workUnderCar> =>
        AutoMovieMotionHumanTasks.workUnderCar({
          ...lying,
          entry: { ...lying.entry, holds: { right: "tool" } },
          params,
        }),
      ), ["affordance", "side"], "an occupied hand cannot reach for the panel");
  }

  /**
   * The rescuer keeps the entry kneel and the casualty reads a live press.
   *
   * Scenarios:
   * 1. Both reaching arms are scheduled on the kneeling base.
   * 2. The lying response reads the named press frame for the whole window.
   * 3. A standing entry and a zero depth refuse at their respective axes.
   */
  async function chestCompression(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const kneeling: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        base: { kind: "kneeling" },
        supports: [
          {
            part: "leftLowerLeg",
            region: "kneeLeft",
            kind: "plant",
            support: { kind: "ground" },
          },
          {
            part: "rightLowerLeg",
            region: "kneeRight",
            kind: "plant",
            support: { kind: "ground" },
          },
        ],
      },
    );
    const shoulders = body.poseResolution
      .prepareBones(["leftUpperArm", "rightUpperArm"])
      .map(kneeling.entry.pose);
    /** Stage a target below and ahead of the entry shoulder. */
    function pressFrame(side: AutoMovieHumanSide): IAutoMovieMotionFrameTarget {
      const { worldPosition: point }: IAutoMovieResolvedBone =
        shoulders[AutoMovieEngineBoneIndex[`${side}UpperArm`]]!;
      return {
        type: "world",
        transform: {
          position: { x: point.x, y: point.y - 0.3, z: point.z + 0.45 },
          rotation: IDENTITY,
        },
      };
    }
    const reach: AutoMovieMotionHumanTasks.ICprReach = {
      leftPalm: pressFrame("left"),
      rightPalm: pressFrame("right"),
      reachSeconds: 0.5,
      holdSeconds: 0.25,
    };
    const reachPlan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanTasks.cprReach({ ...kneeling, params: reach }));
    assertEvent(reachPlan, "handsPlaced", 0.5);
    assert.ok(reachPlan.tracks.some((t) => t.type === "limb" && t.limb === "leftArm") &&
      reachPlan.tracks.some((t) => t.type === "limb" && t.limb === "rightArm") &&
      reachPlan.contacts.some(({ region }) => region === "kneeLeft") &&
      reachPlan.contacts.some(({ region }) => region === "kneeRight"), "both arms are planned over the original knee supports");
    assert.deepEqual(resultRefusal((): ReturnType<typeof AutoMovieMotionHumanTasks.cprReach> =>
        AutoMovieMotionHumanTasks.cprReach({
          ...kneeling,
          entry: { ...kneeling.entry, base: { kind: "standing" } },
          params: reach,
        }),
      ), ["base", "base"], "a standing rescuer cannot use the kneeling placement");

    const lying: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        base: { kind: "lying" },
        supports: [{ part: "back", kind: "lie", support: { kind: "ground" } }],
        props: [
          {
            subject: "press",
            frame: { position: ZERO, rotation: IDENTITY },
            points: {},
            motion: (t: number): IAutoMovieRigidTransform => ({
              position: { x: 0, y: -0.025 * t, z: 0 },
              rotation: IDENTITY,
            }),
          },
        ],
      },
    );
    const response: AutoMovieMotionHumanTasks.ICprChestResponse = {
      by: { type: "root", entity: "press" },
      depth: 0.025,
      seconds: 1.25,
    };
    const chestPlan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanTasks.cprChestResponse({ ...lying, params: response }));
    assertEvent(chestPlan, "compressionWindow", 0);
    assert.ok(chestPlan.tracks.some((track) =>
        track.type === "compression" &&
        track.bone === body.surfaces.regions.sternum.bone &&
        nclose(track.start, 0, 1e-12) && nclose(track.end, 1.25, 1e-12) &&
        chestPlan.inputs.some(({ name, target }) =>
          name === track.input && target.type === "root" && target.entity === "press")), "the sternum reads the pressing frame over the whole lying window");
    assert.ok(chestPlan.contacts.some(({ part, start, end }) =>
        part === "back" && nclose(start, 0, 1e-12) && nclose(end, 1, 1e-12)), "the plan leaves the back supported");
    const declined = readMotionFinding(
        AutoMovieMotionHumanTasks.cprChestResponse({
          ...lying,
          params: { ...response, depth: 0 },
        }),
    );
    assert.deepEqual([declined.kind, declined.axis], ["parameter", "depth"], "zero depth refuses");
  }

  interface IToolFixture {
    context: IAutoMovieMotionHumanActionContext;
    surface: IAutoMovieMotionFrameTarget;
    leftFrame: IAutoMovieRigidTransform;
    point: IAutoMovieVector3;
  }

  interface IStrokeExpectation {
    plan: IAutoMovieMotionHumanPrepared;
    name: string;
    decisive: string;
    events: readonly (readonly [string, number])[];
    frame: IAutoMovieMotionFrameTarget;
    digits: boolean;
  }

  /** Stage short tool strokes around the display of a bent, already held wrist. */
  async function toolFixture(): Promise<IToolFixture> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const rest: IAutoMovieMotionHumanPosture = entry.entry.posture;
    const posture: IAutoMovieMotionHumanPosture = {
      ...rest,
      joints: {
        ...rest.joints,
        rightUpperArm: [35, 22, 0],
        rightLowerArm: [75, 0, 0],
      },
    };
    const posed: IAutoMovieMotionHumanActionContext =
      motionActionContext(body, {}, { posture });
    const bones = body.poseResolution.prepareBones(["rightHand", "leftHand"])
      .map(posed.entry.pose);
    /** Read the entry grip's bone frame. */
    function hand(side: AutoMovieHumanSide): IAutoMovieRigidTransform {
      const bone: IAutoMovieResolvedBone =
        bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
      return { position: bone.worldPosition, rotation: bone.worldRotation };
    }
    const offset: IAutoMovieRigidTransform = {
      position: { x: 0.025, y: -0.01, z: 0.015 },
      rotation: AutoMovieEngineQuaternion.inverse(hand("right").rotation),
    };
    const tool: IAutoMovieMotionHumanProp = {
      subject: "tool",
      frame: { position: ZERO, rotation: IDENTITY },
      points: { tip: { point: TIP, normal: UP } },
      affordances: [
        {
          id: "tip",
          kind: "surface",
          frame: {
            translation: TIP,
            rotation: IDENTITY,
            scale: { x: 1, y: 1, z: 1 },
          },
          extent: null,
        },
      ],
    };
    const resting: IAutoMovieMotionHumanProp = {
      subject: "resting",
      frame: { position: ZERO, rotation: IDENTITY },
      points: {},
    };
    const leftFrame: IAutoMovieRigidTransform = hand("left");
    const rightFrame: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareCompose(hand("right"))(offset);
    const point: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(rightFrame)(TIP);
    return {
      context: motionActionContext(body, {}, {
        posture,
        holds: { right: tool.subject, left: resting.subject },
        carried: { right: offset, left: { position: ZERO, rotation: IDENTITY } },
        props: [tool, resting],
      }),
      surface: {
        type: "world",
        transform: { position: point, rotation: IDENTITY },
      },
      leftFrame,
      point,
    };
  }

  /** Read one authored event in action seconds. */
  function assertEvent(
    plan: IAutoMovieMotionHumanPrepared,
    name: string,
    seconds: number,
  ): void {
    assert.ok(plan.events.filter((event) => event.name === name).length === 1 &&
      nclose(plan.events.find((event) => event.name === name)!.time, seconds, 1e-12), `${name} at ${seconds} seconds`);
  }

  function resultRefusal(read: () => Parameters<typeof readMotionFinding>[0]): readonly string[] {
    const finding: IAutoMovieMotionError = readMotionFinding(read());
    return [finding.kind, finding.axis];
  }


  test("Work and craft templates preserve their staged bases, contacts and cues", async () => {
    await workCraft();
    await brick();
    await carry();
    await underneath();
    await chestCompression();
  });

});
