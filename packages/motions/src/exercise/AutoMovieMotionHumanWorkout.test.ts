import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanWorkout,
} from "../index";
import {
  workoutTemplatePlanFixtures,
} from "../internal/test/motions/authoring/workoutTemplatePlanFixtures";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

/**
 * Pin the four support stations of each staged floor hold.
 *
 * Scenarios:
 *
 * 1. Plank bears on toe tips. Downward dog bears on whole soles.
 * 2. The four windows remain open from entry through the fixed hold.
 * 3. The terminal pose declares a leaning base and admits no cut.
 *
 */
describe("exercise workout template plan floor", () => {
  const { IDENTITY, time } = workoutTemplatePlanFixtures;

  /** Fit the plan at fixed stations taken from the fixture's staged pose. */
  function station(
    bones: IAutoMovieResolvedBones,
    frame: IAutoMovieHumanoidSurfaces.IFrame,
  ): IAutoMovieMotionFrameTargetWorld {
    const placed: IAutoMovieHumanoidSurfaces.IPlaceResult =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(frame)(
        bones[AutoMovieEngineBoneIndex[frame.bone]]!,
      );
    return {
      type: "world",
      transform: {
        position: placed.point,
        rotation: AutoMovieEngineMath.rotationBetween(
          { x: 0, y: 1, z: 0 },
          AutoMovieEngineVector3.scale(placed.normal, -1),
        ),
      },
    };
  }

  test("Pin the four support stations of each staged floor hold", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const rest: (posture: IAutoMovieMotionHumanPosture) => number =
      requireMotionValue(AutoMovieMotionHumanPose.prepareRest(context, {
        support: {
          type: "world",
          transform: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
        },
      }));
    for (const kind of ["plank", "downwardDog"] as const) {
      const plank: boolean = kind === "plank";
      const posture: IAutoMovieMotionHumanPosture = {
        ...entry,
        pitch: plank ? 68 : 140,
        limbs: {},
        joints: {
          leftUpperArm: plank ? [68, 5, 0] : [175, 5, 0],
          rightUpperArm: plank ? [68, 5, 0] : [175, 5, 0],
          leftLowerArm: [5, 0, 0],
          rightLowerArm: [5, 0, 0],
          leftHand: plank ? [-90, 0, 0] : [-50, 0, 0],
          rightHand: plank ? [-90, 0, 0] : [-50, 0, 0],
          leftToes: plank ? [70, 0, 0] : [0, 0, 0],
          rightToes: plank ? [70, 0, 0] : [0, 0, 0],
          leftUpperLeg: plank ? [0, 0, 0] : [105, 0, 0],
          rightUpperLeg: plank ? [0, 0, 0] : [105, 0, 0],
          leftFoot: plank ? [0, 0, 0] : [35, 0, 0],
          rightFoot: plank ? [0, 0, 0] : [35, 0, 0],
        },
      };
      const staged: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        {
          supports: [],
          posture: { ...posture, root: { ...posture.root, y: rest(posture) } },
        },
      );
      const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
        staged.entry.pose,
      );
      const { regions, sockets }: IAutoMovieHumanoidSurfaces.ISurfaces = body.surfaces;
      const params: AutoMovieMotionHumanWorkout.IFloorHold = {
        kind,
        approach: 0.25,
        hold: 2,
        palms: {
          left: station(bones, regions.palmLeft),
          right: station(bones, regions.palmRight),
        },
        feet: {
          left: station(bones, plank ? sockets.toeLeft : sockets.soleLeft),
          right: station(bones, plank ? sockets.toeRight : sockets.soleRight),
        },
      };
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanWorkout.floorHold({ ...staged, params }));
      assert.ok(nclose(time(plan, "supported"), 0.25) &&
          nclose(time(plan, "held"), 2.25) &&
          nclose(plan.end, 2.25), `${kind} fixed floor hold cue`);
      assert.deepEqual(plan.contacts.map(({ part, kind, socket }) => [
          part,
          kind,
          typeof socket === "object" ? socket.type : socket,
        ]), [
          ["leftHand", "bear", undefined],
          ["rightHand", "bear", undefined],
          ["leftFoot", "plant", plank ? "toe" : "point"],
          ["rightFoot", "plant", plank ? "toe" : "point"],
        ], `${kind} palm and foot modes`);
      assert.ok(plan.contacts.every(
          ({ start, end }) => nclose(start, 0) && nclose(end, 1),
        ), `${kind} supports bear throughout`);
      assert.deepEqual([plan.ends?.kind, plan.interrupts], ["leaning", {}], `${kind} terminal supported pose`);
    }
  });
});

/**
 * Pin the fixed ring hang through both fixture sites.
 *
 * Scenarios:
 *
 * 1. Each hand grips its own ring at 0.5 s and retains it to 1.5 s.
 * 2. The hold and its terminal cut keep both rings under a different film
 *    offset, seed and action tempo.
 * 3. A dead hang uses two sites on the same bar. A zero ring hold refuses.
 *
 */
describe("exercise workout template plan rings", () => {
  const { IDENTITY, time } = workoutTemplatePlanFixtures;

  const SIDES: readonly AutoMovieHumanSide[] = ["left", "right"];

  test("Pin the fixed ring hang through both fixture sites", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry: IAutoMovieMotionHumanPosture = motionActionContext(
      body,
      {},
    ).entry.posture;
    const staged: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          ...entry,
          root: { ...entry.root, y: entry.root.y + 0.2 },
          joints: {
            ...entry.joints,
            leftUpperArm: [170, 0, 0],
            rightUpperArm: [170, 0, 0],
          },
          limbs: {},
        },
        supports: [],
      },
    );
    const props: readonly IAutoMovieMotionHumanProp[] = SIDES.map(
      (side: AutoMovieHumanSide): IAutoMovieMotionHumanProp => {
        const grip: IAutoMovieAffordance = {
          id: "grip",
          kind: "bar",
          extent: null,
          frame: {
            translation: AutoMovieMotionHumanHandFrame.prepareOfPose(
              body, side, "grip",
            )(staged.entry.pose).point,
            rotation: IDENTITY,
            scale: { x: 1, y: 1, z: 1 },
          },
        };
        return {
          subject: `${side}Ring`,
          fixed: true,
          frame: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
          points: {},
          affordances: [grip],
        };
      },
    );
    const params: AutoMovieMotionHumanWorkout.IHang = {
      left: { type: "site", entity: "leftRing", site: "grip" },
      right: { type: "site", entity: "rightRing", site: "grip" },
      approach: 0.5,
      hold: 1,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWorkout.IHang> =
      motionActionContext(body, params, {
        pose: staged.entry.pose,
        posture: staged.entry.posture,
        supports: [],
        props,
        offset: 3,
        seed: "rings",
        tempo: 2,
      });
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanWorkout.hangRings(context));
    assert.ok(nclose(time(plan, "supported"), 0.5) &&
        nclose(time(plan, "held"), 1.5) &&
        nclose(plan.end, 1.5), "ring events are fixed and action-local");
    assert.deepEqual(plan.decisive, "supported", "the hang begins at supported");
    for (const side of SIDES) {
      const grip = plan.contacts.find(({ part }) => part === `${side}Hand`);
      assert.deepEqual([grip?.kind, grip?.support], ["grip", { kind: "prop", subject: `${side}Ring`, point: "grip" }], `${side} ring grip`);
      assert.ok(grip !== undefined && nclose(grip.start * plan.end, 0.5) &&
          nclose(grip.end * plan.end, 1.5), `${side} ring window`);
    }
    assert.deepEqual(plan.interrupts.any, [
      {
        window: { start: "held", end: 1 },
        kind: "inertialize",
        entry: 0,
        keep: ["grip"],
      },
    ], "terminal cut keeps both grips");
    const bar: IAutoMovieMotionHumanProp = {
      ...props[0]!,
      subject: "bar",
      affordances: props.map(({ subject, affordances }) => ({
        ...affordances![0]!,
        id: subject,
      })),
    };
    const deadHang: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.deadHang(
      motionActionContext<AutoMovieMotionHumanWorkout.IHang>(
        body,
        {
          ...params,
          left: { type: "site", entity: "bar", site: "leftRing" },
          right: { type: "site", entity: "bar", site: "rightRing" },
        },
        {
          pose: staged.entry.pose,
          posture: staged.entry.posture,
          supports: [],
          props: [bar],
        },
      ),
    ));
    assert.deepEqual(deadHang.contacts.filter(({ kind }) => kind === "grip").map(
        ({ support }) => support,
      ), [
        { kind: "prop", subject: "bar", point: "leftRing" },
        { kind: "prop", subject: "bar", point: "rightRing" },
      ], "the dead hang retains two grips on one bar");
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanWorkout.hangRings({
          ...context,
          params: { ...params, hold: 0 },
    }));
    assert.deepEqual([refused.kind, refused.axis], ["parameter", "hold"], "zero ring hold");
  });
});

describe("exercise beat footwork plan figures", () => {
  /** A figure's clock and which foot bears on each landing. */
  interface IFigure {
    params: AutoMovieMotionHumanWorkout.IDance;
    beats: readonly number[];
    feet: readonly AutoMovieHumanSide[];
    end: number;
  }

  const EPSILON: number = 1e-12;

  /**
   * Pin each solo figure's departures, footfalls and settling cut.
   *
   * Scenarios:
   * 1. Step-touch reverses direction after two beats and the other foot leads.
   * 2. A left-leading box alternates feet through six beats of an uneven score,
   *    including the second departure at 0.65 s, 80 % of the 0.75 s interval
   *    before its beat.
   * 3. Both figures land on every score cue without moving the exit before the
   *    final landing.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name both figures, the timing sources and the contact and cut behavior.
   * @evidence contracts/development/testing.md#behavioral-verification The public dance template prepares each figure from one standing body and its beat inputs. The plan exposes contact windows, event times and the cut.
   * @evidence contracts/development/testing.md#independent-expectations Each row states its expected beat clock and foot order. A foot departs 80 % of the preceding beat interval before its beat, the walking step's swing share the template documents, independently of the plan.
   */
  test("Pin each solo figure's departures, footfalls and settling cut", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const irregular: readonly number[] = [0.5, 1.25, 1.75, 2.25, 2.75, 3.5];
    const cases: readonly IFigure[] = [
      {
        params: { kind: "stepTouch", count: 4 },
        beats: [0.5, 1, 1.5, 2],
        feet: ["right", "left", "left", "right"],
        end: 2.5,
      },
      {
        params: {
          kind: "boxStep",
          count: 6,
          side: "left",
          lock: { of: "score", mode: "exact" },
        },
        beats: irregular,
        feet: ["left", "right", "left", "right", "left", "right"],
        end: 4.25,
      },
    ];
    for (const { params, beats, feet, end } of cases) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.dance(
        {
          ...motionActionContext(body, params, { offset: 10, tempo: 2 }),
          cue: () => ({
            success: true,
            value: irregular.map(
              (time: number): IAutoMovieScheduleCue => ({
                name: "beat",
                time: 10 + time,
              }),
            ),
          }),
        },
      ));
      assert.deepStrictEqual(plan.decisive, "beat1", `${params.kind} decisive event`);
      assert.deepStrictEqual(plan.interrupts.stand?.[0]?.window.start, "relax", `${params.kind} cut starts at relax`);
      assert.ok(nclose(plan.end, end, EPSILON), `${params.kind} settles for the last interval`);
      for (const [index, seconds] of beats.entries()) {
        const departure: number = seconds - 0.8 * (seconds - (beats[index - 1] ?? 0));
        const foot: IAutoMovieMotionHumanPreparedContact["part"] = `${feet[index]!}Foot`;
        assert.ok(plan.contacts.some(({ part, end: until, kind }) =>
            part === foot && kind === "plant" && nclose(until * end, departure, EPSILON),
          ), `${params.kind} foot ${index + 1} leaves 80 % of the preceding interval before its beat`);
        const names: readonly string[] = [
          `beat${index + 1}`,
          `footfall${index + 1}`,
        ];
        assert.ok(names.every((name: string): boolean =>
            nclose(plan.events.find((event) => event.name === name)?.time ?? -1, seconds, EPSILON),
          ) && plan.contacts.some(({ part, start, kind }) =>
            part === foot && kind === "plant" && nclose(start * end, seconds, EPSILON),
          ), `${params.kind} landing ${index + 1} has its beat, footfall and bearing window`);
      }
    }
  });

  /**
   * Pin the hips of the planted bounce on its beats.
   *
   * Scenarios:
   * 1. A bounce at 120 bpm with a 60 mm excursion lowers the hips 60 mm on
   *    each half-second beat and raises them back to standing height at each
   *    lead-in, 80 % of a beat before its beat, the hips never travelling
   *    over the floor.
   * 2. Each foot bears one plant from entry to the end.
   * 3. An excursion of zero is refused on `excursion`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the bounce's hip travel, its timing, the planted feet and the refused excursion.
   * @evidence contracts/development/testing.md#behavioral-verification The public dance template prepares the bounce from its authored excursion and the evaluator reads its displayed hips.
   * @evidence contracts/development/testing.md#independent-expectations The expected depth and beat seconds follow from the tempo, the documented lead-in of a walking step's swing share and the authored excursion, not from the plan.
   */
  test("Pin the hips of the planted bounce on its beats", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const TOLERANCE: number = 0.002;
    const EXCURSION: number = 0.06;
    const beats: readonly number[] = [0.5, 1, 1.5, 2];
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWorkout.IDance> =
      motionActionContext<AutoMovieMotionHumanWorkout.IDance>(
        body,
        { kind: "bounce", count: beats.length, excursion: EXCURSION },
        { tempo: 2 },
      );
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.dance(context));
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    function hips(t: number): IAutoMovieMotionHumanPosture["root"] {
      return read(t, [], undefined, entry).root;
    }
    for (const foot of ["leftFoot", "rightFoot"] as const)
      assert.ok(plan.contacts.filter(({ part }) => part === foot).length === 1 &&
          plan.contacts.some(({ part, kind: contact, start, end }) =>
            part === foot && contact === "plant" && nclose(start, 0) && nclose(end, 1),
          ), `the bounce keeps the ${foot} planted throughout: ${JSON.stringify(
            plan.contacts
              .filter(({ part }) => part === foot)
              .map(({ kind: contact, start, end }) => ({ contact, start, end })),
          )}`);
    for (const [index, beat] of beats.entries()) {
      const down: IAutoMovieMotionHumanPosture["root"] = hips(beat);
      // Each lead-in opens 80 % of the half-second beat before its beat.
      const up: IAutoMovieMotionHumanPosture["root"] = hips(beat - 0.8 * 0.5);
      assert.ok(nclose(up.y, entry.root.y, TOLERANCE) &&
          nclose(up.x, entry.root.x, TOLERANCE) &&
          nclose(up.z, entry.root.z, TOLERANCE), `the bounce stands upright at lead-in ${index + 1}: hips ${JSON.stringify(up)} against ${JSON.stringify(entry.root)}`);
      assert.ok(nclose(entry.root.y - down.y, EXCURSION, TOLERANCE) &&
          nclose(down.x, entry.root.x, TOLERANCE) &&
          nclose(down.z, entry.root.z, TOLERANCE), `bounce beat ${index + 1} lowers the hips ${EXCURSION} m in place: hips ${JSON.stringify(down)} against ${JSON.stringify(entry.root)}`);
    }
    const refused = AutoMovieMotionHumanWorkout.dance({ ...context, params: { kind: "bounce", count: beats.length, excursion: 0 } });
    const finding = readMotionFinding(refused);
    assert.equal(refused.value, null);
    assert.deepEqual([finding.kind, finding.path], ["parameter", "excursion"], "a bounce of no excursion");
  });

  /**
   * Pin the hips of the planted sway on its beats.
   *
   * Scenarios:
   * 1. A sway at 120 bpm from the right with a 50 mm excursion carries the
   *    hips 50 mm toward the right ankle on beats 1 and 3 and toward the left
   *    on beats 2 and 4, along the line between the ankles, and centres them
   *    by the end.
   * 2. Each foot bears one plant from entry to the end.
   * 3. An excursion of zero, or past one ankle, is refused on `excursion`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the sway's hip travel, its sides and timing, the planted feet and the refused excursions.
   * @evidence contracts/development/testing.md#behavioral-verification The public dance template prepares the sway from its authored excursion and the evaluator reads its displayed hips.
   * @evidence contracts/development/testing.md#independent-expectations The expected shifts follow from the entry's ankles, the tempo and the authored excursion, not from the plan.
   */
  test("Pin the hips of the planted sway on its beats", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const TOLERANCE: number = 0.002;
    const EXCURSION: number = 0.05;
    const beats: readonly number[] = [0.5, 1, 1.5, 2];
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWorkout.IDance> =
      motionActionContext<AutoMovieMotionHumanWorkout.IDance>(
        body,
        { kind: "sway", count: beats.length, excursion: EXCURSION, side: "right" },
        { tempo: 2 },
      );
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.dance(context));
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    function shift(t: number): { x: number; z: number } {
      const root: IAutoMovieMotionHumanPosture["root"] = read(t, [], undefined, entry).root;
      return { x: root.x - entry.root.x, z: root.z - entry.root.z };
    }
    for (const foot of ["leftFoot", "rightFoot"] as const)
      assert.ok(plan.contacts.filter(({ part }) => part === foot).length === 1 &&
          plan.contacts.some(({ part, kind: contact, start, end }) =>
            part === foot && contact === "plant" && nclose(start, 0) && nclose(end, 1),
          ), `the sway keeps the ${foot} planted throughout`);
    // The unit line from the left ankle to the right.
    const { left, right } = context.entry.feet;
    const span: number = Math.hypot(right.ankle.x - left.ankle.x, right.ankle.z - left.ankle.z);
    const toRight = { x: (right.ankle.x - left.ankle.x) / span, z: (right.ankle.z - left.ankle.z) / span };
    for (const [index, beat] of beats.entries()) {
      const sign: number = index % 2 === 0 ? 1 : -1;
      const moved = shift(beat);
      assert.ok(nclose(moved.x, sign * EXCURSION * toRight.x, TOLERANCE) &&
          nclose(moved.z, sign * EXCURSION * toRight.z, TOLERANCE), `sway beat ${index + 1} carries the hips ${EXCURSION} m toward the ${sign > 0 ? "right" : "left"} foot: ${JSON.stringify(moved)}`);
    }
    const centred = shift(plan.end);
    assert.ok(nclose(centred.x, 0, TOLERANCE) && nclose(centred.z, 0, TOLERANCE), `the sway centres the hips by the end: ${JSON.stringify(centred)}`);
    for (const excursion of [0, span])
      assert.deepEqual(
        (() => {
          const refused = AutoMovieMotionHumanWorkout.dance({ ...context, params: { kind: "sway", count: beats.length, excursion } });
          assert.equal(refused.value, null);
          const finding = readMotionFinding(refused);
          return [finding.kind, finding.path];
        })(),
        ["parameter", "excursion"],
        `a sway of ${excursion} m refuses`,
      );
  });
});

/**
 * Pin the dance turns' pivot steps on the beat.
 *
 * Scenarios:
 *
 * 1. A right spin of four beats at 120 bpm lands its stepping foot on each
 *    half-second beat (`step1` to `step4`), keeps the right foot bearing
 *    from the act's start to its end, settles one beat and opens its cuts
 *    after the last landing.
 * 2. A left underarm turn of three beats at 90 bpm raises the hand first:
 *    its stroke ends before the first landing, a beat later, the landings
 *    are a beat apart, the last falls where the hand starts down, and the
 *    left foot bears throughout.
 * 3. Both turns report the head's lead (`turn.headLead`) and the free arms'
 *    carriage (`dance.carriageShoulder`, `dance.carriageAbduction`,
 *    `dance.carriageElbow`) among their defaults.
 * 4. Two beats, a fractional count and a zero tempo refuse.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each turn's beat clock, its pivot foot, the raised hand's stroke, the defaults its head and arms read and the refused inputs.
 * @evidence contracts/development/testing.md#behavioral-verification The public dance template prepares each turn from one standing body and reads only its events, contact windows, cuts, reported defaults and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The landing seconds follow from 60 / bpm and the documented one step a beat, the pivot from `side`, independently of the plan.
 */
describe("exercise dance turn plan", () => {
  const { time } = workoutTemplatePlanFixtures;
  const EPSILON: number = 1e-9;

  test("Pin the dance turns' pivot steps on the beat", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const spin: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.dance(
      motionActionContext<AutoMovieMotionHumanWorkout.IDance>(body, {
        kind: "spin",
        count: 4,
        side: "right",
      }),
    ));
    for (const beat of [1, 2, 3, 4])
      assert.ok(nclose(time(spin, `step${beat}`), 0.5 * beat, EPSILON), `spin landing ${beat} on its beat`);
    assert.ok(nclose(spin.end, 2.5, EPSILON), "the spin settles one beat after its last landing");
    assert.ok(spin.contacts.some(({ part, kind, start, end }) =>
        part === "rightFoot" && kind === "plant" && nclose(start, 0) && nclose(end, 1),
      ), "the right foot pivots bearing throughout");
    assert.ok(Object.values(spin.interrupts).every((rows) =>
        (rows ?? []).every(({ window }) => window.start === "turned"),
      ), "cuts open once the turn has settled");

    const turn: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.dance(
      motionActionContext<AutoMovieMotionHumanWorkout.IDance>(body, {
        kind: "underarmTurn",
        count: 3,
        side: "left",
        bpm: 90,
      }),
    ));
    const beat: number = 60 / 90;
    const first: number = time(turn, "step1");
    assert.ok(time(turn, "strokeEnd") >= 0 && nclose(first - time(turn, "strokeEnd"), beat, EPSILON), "the hand is raised a beat before the first landing");
    assert.ok(nclose(time(turn, "step2") - first, beat, EPSILON) && nclose(time(turn, "step3") - first, 2 * beat, EPSILON), "the landings are a beat apart");
    assert.ok(nclose(time(turn, "retract"), time(turn, "step3"), EPSILON), "the hand starts down at the last landing");
    assert.ok(turn.contacts.some(({ part, kind, start, end }) =>
        part === "leftFoot" && kind === "plant" && nclose(start, 0) && nclose(end, 1),
      ), "the left foot pivots bearing throughout");
    for (const [name, planned] of [["spin", spin], ["underarmTurn", turn]] as const)
      for (const key of ["turn.headLead", "dance.carriageShoulder", "dance.carriageAbduction", "dance.carriageElbow"])
        assert.ok(planned.defaults.some((use) => use.key === key), `${name} reports ${key}`);

    for (const [params, axis] of [
      [{ kind: "spin", count: 2 }, "count"],
      [{ kind: "underarmTurn", count: 3.5 }, "count"],
      [{ kind: "spin", count: 4, bpm: 0 }, "bpm"],
    ] as const satisfies readonly (readonly [AutoMovieMotionHumanWorkout.IDanceTurn, string])[]) {
      const refused = AutoMovieMotionHumanWorkout.dance(motionActionContext<AutoMovieMotionHumanWorkout.IDance>(body, params));
      assert.equal(refused.value, null);
      const finding = readMotionFinding(refused);
      assert.deepStrictEqual([finding.kind, finding.path], ["parameter", axis], `${params.kind} ${axis} refusal`);
    }
  });
});

describe("exercise workout template plan standing", () => {
  const { IDENTITY, time } = workoutTemplatePlanFixtures;

  /**
   * Whether a drawn second lies within reach of its nominal: each moving leg
   * of a standing row is its own trial, at most two spreads of a novice's
   * 10 % repetition scatter from its seconds (`varyStandingWorkoutSteps`),
   * and the holds are kept, so a cue strays at most a fifth of its nominal.
   */
  function near(actual: number, nominal: number): boolean {
    return Math.abs(actual - nominal) <= 0.2 * nominal + 1e-9;
  }

  /** One repetition's first arrival, release and ending in local seconds. */
  const ROWS: readonly (readonly [
    kind: AutoMovieMotionHumanWorkout.Standing,
    arrival: string,
    when: number,
    release: number,
    end: number,
  ])[] = [
    ["arabesque", "reachEnd1", 1.5, 4.5, 6],
    ["armCircles", "front1", 0.65, 1.7, 2],
    ["backSquat", "bottom1", 2.6, 3.8, 4.6],
    ["bentOverRow", "top1", 1.7, 2.9, 3.7],
    ["calfRaise", "top1", 0.6, 1.7, 1.7],
    ["chestStretch", "reachEnd1", 1.5, 21.5, 23],
    ["chestTrap", "contact1", 0.3, 0.9, 0.9],
    ["closedHold", "reachEnd1", 1, 6, 7],
    ["curl", "top1", 1.7, 2.9, 3.7],
    ["deadlift", "bottom1", 1.5, 2.7, 2.7],
    ["frontRaise", "top1", 1.7, 2.9, 3.7],
    ["frontSquat", "bottom1", 2.6, 3.8, 4.6],
    ["gobletSquat", "bottom1", 2.6, 3.8, 4.6],
    ["goodMorning", "bottom1", 2.6, 3.8, 4.6],
    ["kettlebellSwing", "float1", 1.2, 1.7, 2.5],
    ["lateralRaise", "top1", 1.7, 2.9, 3.7],
    ["legSwings", "front1", 0.4, 1.3, 1.3],
    ["lowBlock", "blocked1", 0.6, 1.2, 1.6],
    ["overheadPress", "lockout1", 1.8, 2.8, 3.6],
    ["powerClean", "extension1", 1.45, 4.55, 5.55],
    ["risingBlock", "blocked1", 0.6, 1.2, 1.6],
    ["romanianDeadlift", "bottom1", 2.6, 3.8, 4.6],
    ["shrug", "top1", 1.4, 2.2, 3],
    ["snatch", "extension1", 1.45, 4.9, 5.9],
    ["streetRock", "up1", 0.75, 1, 1.5],
    ["thighTrap", "contact1", 0.3, 0.9, 0.9],
    ["tricepsExtension", "lockout1", 1.7, 2.9, 3.7],
    ["tricepsStretch", "reachEnd1", 1.5, 21.5, 23],
  ];

  /**
   * Pin the sequence of the standing workout's authored cues and supports.
   *
   * Scenarios:
   *
   * 1. Every row has its own first arrival and the expected release and end
   *    seconds for one repetition, each within the repetition's timing
   *    scatter. The single-leg rows bear on the left foot.
   * 2. Two curls number their own cues and retain the right-hand load.
   *    Reading the first flexion after the second replays the same key.
   * 3. A chest stretch keeps a fixed hold when the action tempo changes.
   *    Staying on the last pose removes the release phase.
   * 4. Zero and fractional counts, a negative hold and an absent grip refuse.
   * 5. A calf raise pivots about the balls of both feet. The unloaded clean
   *    has separate extension, catch and rack cues.
   *
   */
  test("Pin the sequence of the standing workout's authored cues and supports", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [kind, arrival, when, release, end] of ROWS) {
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanWorkout.workout(
          motionActionContext(body, { kind, count: 1 }),
        ));
      assert.ok(near(time(plan, arrival), when) &&
          near(time(plan, "release"), release) &&
          near(time(plan, "relax"), end) &&
          nclose(plan.end, time(plan, "relax")), `${kind} authored seconds: ${time(plan, arrival)}, ${time(plan, "release")}, ${plan.end}`);
      assert.deepStrictEqual(plan.contacts.filter(({ kind }) => kind === "plant").map(
          ({ part }) => part,
        ), kind === "arabesque" || kind === "legSwings" || kind === "thighTrap"
          ? ["leftFoot"]
          : ["leftFoot", "rightFoot"], `${kind} planted feet`);
      assert.ok(plan.contacts
          .filter(({ kind }) => kind === "plant")
          .every(({ start, end }) => nclose(start, 0) && nclose(end, 1)), `${kind} support lasts the exercise`);
    }

    const calf: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.workout(
      motionActionContext(body, { kind: "calfRaise", count: 1 }),
    ));
    assert.deepStrictEqual(calf.contacts.filter(({ kind }) => kind === "plant").map(
        ({ socket }) => socket,
      ), ["ball", "ball"], "the heel lift keeps the two ball contacts");
    const clean: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.workout(
      motionActionContext(body, { kind: "powerClean", count: 1 }),
    ));
    for (const [cue, seconds] of [
      ["extension1", 1.45], ["catch1", 1.75], ["rack1", 2.75], ["start1", 4.25],
    ] as const)
      assert.ok(near(time(clean, cue), seconds), `${cue} at its original stage`);
    assert.deepStrictEqual(clean.holds, [], "the clean names no held equipment");

    const mountain: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.mountainPose(
      motionActionContext(body, { sway: 0 }, { tempo: 2, offset: 5 }),
    ));
    assert.ok(nclose(mountain.end, 10), "mountain keeps its ten-second stand");
    assert.deepStrictEqual(mountain.events.map(({ name }) => name), ["settled"], "mountain keeps the stand's cue");

    const dumbbell: IAutoMovieMotionHumanProp = {
      subject: "dumbbell",
      fixed: false,
      frame: { position: { x: 0.3, y: 0.8, z: 0 }, rotation: IDENTITY },
      points: {},
    };
    const loaded: AutoMovieMotionHumanWorkout.ILoaded = {
      kind: "curl",
      count: 2,
      load: { prop: dumbbell.subject, hand: "right" },
    };
    const curlContext: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWorkout.ILoaded> =
      motionActionContext(body, loaded, {
        props: [dumbbell],
        holds: { right: dumbbell.subject },
      });
    const curl: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanWorkout.workout(curlContext));
    assert.deepStrictEqual(curl.events.map(({ name }) => name), [
        "enter",
        "curl1",
        "top1",
        "lower1",
        "down1",
        "curl2",
        "top2",
        "lower2",
        "down2",
        "release",
        "relax",
      ], "the second curl repeats the authored cue order");
    assert.ok(curl.contacts.some(({ part, kind, support, start, end }) =>
        part === "rightHand" && kind === "grip" && support.kind === "prop" &&
        support.subject === dumbbell.subject && nclose(start, 0) && nclose(end, 1),
      ), "the named load remains with the right hand");
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, curl);
    const first: IAutoMovieMotionHumanPosture =
      read(time(curl, "top1"), [], ["rightArm"], curlContext.entry.posture);
    read(time(curl, "top2"), [], ["rightArm"], curlContext.entry.posture);
    const replay: IAutoMovieMotionHumanPosture =
      read(time(curl, "top1"), [], ["rightArm"], curlContext.entry.posture);
    assert.ok(nclose(first.joints.rightLowerArm?.[0] ?? -1, 140) &&
        nclose(replay.joints.rightLowerArm?.[0] ?? -1, 140), "the first curl replays its authored 140 degree elbow flexion");
    const stretch: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanWorkout.workout(
        motionActionContext(
          body,
          { kind: "chestStretch", hold: 2, stay: true },
          {
            offset: 10,
            tempo: 2,
            seed: "other",
          },
        ),
      ));
    assert.ok(near(time(stretch, "reachEnd1"), 3) &&
        nclose(stretch.end - time(stretch, "reachEnd1"), 2) &&
        !stretch.events.some(({ name }) => name === "release"), "tempo doubles entry time and leaves the hold at two seconds");

    for (const [params, kind, axis] of [
      [{ kind: "curl", count: 0 }, "parameter", "count"],
      [{ kind: "curl", count: 1.5 }, "parameter", "count"],
      [{ kind: "chestStretch", hold: -0.01 }, "parameter", "hold"],
      [loaded, "affordance", "prop"],
    ] as const) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanWorkout.workout(motionActionContext(body, params)),
      );
      assert.deepStrictEqual([refusal?.kind, refusal?.axis], [kind, axis], `${axis} refusal`);
    }
  });

  /** A wall whose face stands 0.6 m behind the performer, its normal turned by `yaw` degrees from the performer's heading. */
  function wall(yaw: number): IAutoMovieMotionHumanProp {
    const half: number = (yaw * Math.PI) / 360;
    // +Y laid to +Z (a quarter turn about +X), then turned about +Y.
    const upright: IAutoMovieQuaternion = { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };
    const turn: IAutoMovieQuaternion = { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) };
    return {
      subject: "wall",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
      points: {},
      fixed: true,
      affordances: [
        {
          id: "face",
          kind: "surface",
          frame: {
            translation: { x: 0, y: 1, z: -0.6 },
            rotation: AutoMovieEngineQuaternion.multiply(turn, upright),
            scale: { x: 1, y: 1, z: 1 },
          },
          extent: null,
        },
      ],
    };
  }

  /**
   * Pin the wall sit's plan.
   *
   * Scenarios:
   *
   * 1. From standing with a wall behind, the sitter goes down from `enter`,
   *    holds seated from `seated` for the asked seconds and rises from
   *    `release` to stand at `relax`; both feet bear throughout, and the
   *    wall bears from `seated` to `release`.
   * 2. A wall face that faces away from the sitter refuses on `on`, and a
   *    negative hold on `hold`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the wall sit's cues, its feet's and the wall's windows and its refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Calls AutoMovieMotionHumanWorkout.workout from a standing entry with a staged wall and reads only the published cues, contact windows and refusals.
   * @evidence contracts/development/testing.md#independent-expectations The windows follow from the documented cues, and the hold from the asked seconds, since a held phase keeps its length.
   */
  test("A wall sit goes down onto the wall behind, holds and stands again", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const on: AutoMovieMotionHumanWorkout.IWallSit["on"] = { kind: "prop", subject: "wall", point: "face" };
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.workout(
      motionActionContext<AutoMovieMotionHumanWorkout.IWallSit>(body, { kind: "wallSit", on, hold: 2 }, { props: [wall(0)] }),
    ));
    const cues: number[] = ["enter", "seated", "release", "relax"].map((name: string): number => time(plan, name));
    assert.ok(cues.every((t: number, i: number): boolean => i === 0 || t > cues[i - 1]!), `cues ${cues.join(", ")}`);
    assert.ok(nclose(cues[2]! - cues[1]!, 2), "the wall sit holds its two seconds");
    for (const foot of ["leftFoot", "rightFoot"])
      assert.ok(
        plan.contacts.some(({ part, kind, start, end }) => part === foot && kind === "plant" && nclose(start, 0) && nclose(end, 1)),
        `${foot} bears throughout`,
      );
    assert.ok(
      plan.contacts.some(({ support, start, end }) =>
        support.kind === "prop" && support.subject === "wall" &&
        nclose(start, cues[1]! / plan.end) && nclose(end, cues[2]! / plan.end)),
      "the wall bears from seated to release",
    );
    for (const [params, props, axis] of [
      [{ kind: "wallSit", on }, [wall(180)], "on"],
      [{ kind: "wallSit", on, hold: -1 }, [wall(0)], "hold"],
    ] as const) {
      const refusal = AutoMovieMotionHumanWorkout.workout(motionActionContext(body, params, { props }));
      assert.equal(refusal.success, false);
      assert.equal(refusal.value, null);
      assert.equal(refusal.errors[0]?.axis, axis, `${axis} refusal`);
    }
  });
});
