import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGesture,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { AutoMovieArchetypeSphericalBall } from "@automovie/archetypes";
import { FamilyCaseKit } from "../executable/cases/FamilyCaseKit";
import {
  prepareFrame as humanHandPrepareFrame,
} from "../internal/hand-placement/human-hand/prepareFrame";
import { assertDeepClose } from "../internal/test/motions/assertDeepClose";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

test("crouch prepares its requested balance at the named hold", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanEveryday.crouch({
    ...motionActionContext(body, { balance: { by: "trunk" as const } }),
    settled: true,
  }));
  const lowest = motion.events.find(({ name }) => name === "lowest");
  const ascend = motion.events.find(({ name }) => name === "ascend");
  assert.ok(lowest && ascend && lowest.time < ascend.time);
  assert.ok(motion.balanceWindow);
  assert.equal(motion.balanceWindow.by, "trunk");
  assert.equal(motion.balanceWindow.start, lowest.time);
  assert.equal(motion.balanceWindow.end, ascend.time);
});

/**
 * A standing lean bears on the named fixture over its contact phase.
 *
 * Scenarios:
 *
 * 1. The back meets a vertical wall, the left forearm meets a counter and the
 *    right forearm meets a rail. Each fixture bears from 0.75 to 2 seconds of
 *    a three-second action, with both feet planted through the standing exit.
 * 2. A different tempo preserves the fixed event times and bearing windows.
 *    Reading held poses in reverse order preserves both soles within 5 mm of
 *    their entry sites, and a repeated read returns the same root.
 * 3. The same forearm cue refuses a crouched entry, an unplanted foot, an
 *    occupied hand and a hold of zero seconds on their respective axes.
 */
describe("everyday lean on plan", () => {
  /** Read the held feet on the displayed posture and repeat a sampled second. */
  function plantedSoles(
    context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanEveryday.ILeanOn>,
    plan: IAutoMovieMotionHumanPrepared,
  ): void {
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(context.body, plan);
    const props: readonly ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] =
      plan.inputs.map(
        (
          input: IAutoMovieMotionHumanPreparedInput,
        ): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =>
          AutoMovieMotionHumanFrame.prepareSample(context, input),
      );
    const placements: readonly ISole[] = ["soleLeft", "soleRight"].map(
      (site: string): ISole => {
        const target: IAutoMovieMotionFrameTargetSite = { type: "site", site };
        return {
          target,
          expected: requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, { target })(0))
            .position,
        };
      },
    );
    function sample(time: number): IAutoMovieMotionHumanPosture {
      return read(
        time,
        props.map((at: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(at(time))),
        undefined,
        context.entry.posture,
      );
    }
    const atContact: IAutoMovieMotionHumanPosture = sample(0.75);
    for (const time of [1.9, 1.3, 0.75]) {
      const posture: IAutoMovieMotionHumanPosture = sample(time);
      const displayed: IAutoMovieMotionHumanActionContext = {
        ...context,
        entry: { ...context.entry, posture },
      };
      for (const { target, expected } of placements) {
        const actual: IAutoMovieVector3 = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(
          displayed,
          { target },
        )(0)).position;
        const slip: number = AutoMovieEngineVector3.distance(actual, expected);
        assert.ok(
          slip <= AutoMovieEngineFilmTolerance.SLIP,
          `${target.site} at ${time}: ${slip} m`,
        );
      }
    }
    assert.ok(
      nclose(
        AutoMovieEngineVector3.distance(sample(0.75).root, atContact.root),
        0,
      ),
    );
  }

  /** A sole's body site and its standing position before the lean. */
  interface ISole {
    target: IAutoMovieMotionFrameTargetSite;
    expected: IAutoMovieVector3;
  }

  /** The one effector and the material frame each fixture supplies. */
  interface IFixture {
    name: string;
    part: IAutoMovieMotionHumanPreparedContact["part"];
    effector: AutoMovieMotionHumanEveryday.ILeanOn["effector"];
    position: IAutoMovieVector3;
    rotation: IAutoMovieQuaternion;
    angle: number;
  }

  /** Set a fixture's contact site in a standing performer's scene. */
  function entry(
    body: IAutoMovieMotionHumanBody,
    fixture: IFixture,
    tempo?: number,
  ): IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanEveryday.ILeanOn> {
    const prop: IAutoMovieMotionHumanProp = {
      subject: fixture.name,
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      fixed: true,
      affordances: [
        {
          id: "rest",
          kind: "surface",
          frame: {
            translation: fixture.position,
            rotation: fixture.rotation,
            scale: { x: 1, y: 1, z: 1 },
          },
          extent: null,
        },
      ],
    };
    return motionActionContext<AutoMovieMotionHumanEveryday.ILeanOn>(
      body,
      {
        effector: fixture.effector,
        target: { type: "site", entity: fixture.name, site: "rest" },
        angle: fixture.angle,
        approach: 0.75,
        hold: 1.25,
        recovery: 1,
      },
      { props: [prop], ...(tempo === undefined ? {} : { tempo }) },
    );
  }

  /** Read a named event's action second. */
  function event(plan: IAutoMovieMotionHumanPrepared, name: string): number {
    const result: IAutoMovieMotionEvent | undefined = plan.events.find(
      (item: IAutoMovieMotionEvent): boolean => item.name === name,
    );
    assert.ok(result, `${name} event`);
    return result.time;
  }

  test("A standing lean bears on the named fixture over its contact phase", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const flat: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const vertical: IAutoMovieQuaternion = {
      x: Math.SQRT1_2,
      y: 0,
      z: 0,
      w: Math.SQRT1_2,
    };
    const fixtures: readonly IFixture[] = [
      {
        name: "wall",
        part: "back",
        effector: { type: "back" },
        position: { x: 0, y: 1.37, z: -0.2 },
        rotation: vertical,
        angle: 8,
      },
      {
        name: "counter",
        part: "leftLowerArm",
        effector: { type: "forearm", side: "left" },
        position: { x: 0.22, y: 1.04, z: 0.29 },
        rotation: flat,
        angle: 15,
      },
      {
        name: "rail",
        part: "rightLowerArm",
        effector: { type: "forearm", side: "right" },
        position: { x: -0.23, y: 1.12, z: 0.33 },
        rotation: flat,
        angle: 13,
      },
    ];
    for (const fixture of fixtures) {
      const context: IAutoMovieMotionHumanActionContext<
        AutoMovieMotionHumanEveryday.ILeanOn
      > = entry(body, fixture);
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanEveryday.leanOn(context));
      assert.ok(nclose(plan.end, 3));
      assert.equal(plan.decisive, "contact");
      assert.ok(nclose(event(plan, "contact"), 0.75));
      assert.ok(nclose(event(plan, "release"), 2));

      for (const foot of ["leftFoot", "rightFoot"] as const)
        assert.ok(
          plan.contacts.some(
            (window: IAutoMovieMotionHumanPreparedContact): boolean =>
              window.part === foot &&
              window.kind === "plant" &&
              window.support.kind === "ground" &&
              nclose(window.start, 0) &&
              nclose(window.end, 1),
          ),
          `${fixture.name} keeps ${foot} planted`,
        );
      const windows: IAutoMovieMotionHumanPreparedContact[] = plan.contacts.filter(
        (window: IAutoMovieMotionHumanPreparedContact): boolean =>
          window.part === fixture.part,
      );
      assert.equal(windows.length, 1, `${fixture.name} bearing window count`);
      const bearing: IAutoMovieMotionHumanPreparedContact | undefined = windows[0];
      assert.ok(bearing);
      assert.equal(bearing.kind, "bear");
      assert.ok(bearing.support.kind === "prop");
      assert.equal(bearing.support.subject, fixture.name);
      assert.equal(bearing.support.point, "rest");
      assert.ok(nclose(bearing.start, 0.25));
      assert.ok(nclose(bearing.end, 2 / 3));
      assert.equal(plan.ends?.kind, "standing");
      assert.deepEqual(plan.interrupts.stand?.[0]?.window, { start: 1, end: 1 });

      const replay: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanEveryday.leanOn(entry(body, fixture, 0.5)));
      assert.ok(nclose(event(replay, "contact"), 0.75));
      assert.ok(nclose(event(replay, "release"), 2));
      assert.ok(
        replay.contacts.some(
          (window: IAutoMovieMotionHumanPreparedContact): boolean =>
            window.part === fixture.part &&
            nclose(window.start, 0.25) &&
            nclose(window.end, 2 / 3),
        ),
      );
      plantedSoles(context, plan);
    }

    const valid: IAutoMovieMotionHumanActionContext<
      AutoMovieMotionHumanEveryday.ILeanOn
    > = entry(body, fixtures[1]!);
    {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanEveryday.leanOn({
          ...valid,
          entry: { ...valid.entry, base: { kind: "crouched" } },
        }));
      assert.deepEqual([finding.kind, finding.axis], ["base", "base"]);
    }
    {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanEveryday.leanOn({
          ...valid,
          entry: {
            ...valid.entry,
            feet: {
              ...valid.entry.feet,
              right: { ...valid.entry.feet.right, planted: false },
            },
          },
        }));
      assert.deepEqual([finding.kind, finding.axis], ["base", "base"]);
    }
    {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanEveryday.leanOn({
          ...valid,
          entry: { ...valid.entry, holds: { left: "bag" } },
        }));
      assert.deepEqual([finding.kind, finding.axis], ["affordance", "effector.side"]);
    }
    {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanEveryday.leanOn({
          ...valid,
          params: { ...valid.params, hold: 0 },
        }));
      assert.deepEqual([finding.kind, finding.axis], ["parameter", "hold"]);
    }
  });
});

describe("everyday gesture geometry", () => {
  const ACTOR = "a";

  const WAVE_TRANSPORT_SPEED: number = 2.5;

  function stopPalm(
    body: IAutoMovieMotionHumanBody,
    side: AutoMovieHumanSide,
  ): void {
    const take: AutoMovieMotionHumanPerformance = perform(body, {
      kind: "stopPalm",
      hand: side,
    });
    const start: number = FamilyCaseKit.event(take, "strokeStart");
    const end: number = FamilyCaseKit.event(take, "strokeEnd");
    const bones = take.bones(ACTOR)((start + end) / 2);
    const palm = humanHandPrepareFrame(body, side, "palm", "flat")(bones);
    const shoulder =
      bones[AutoMovieEngineBoneIndex[`${side}UpperArm`]]!.worldPosition;
    assert.ok((() => Math.abs(palm.point.y - shoulder.y) <= 0.01 && palm.normal.z > 0.98)(), `${side} palm at the displayed shoulder level`);
  }

  function perform(
    body: IAutoMovieMotionHumanBody,
    params: IAutoMovieMotionHumanGesture.IParams,
  ): AutoMovieMotionHumanPerformance {
    return new AutoMovieMotionHumanPerformance({
      seed: "everyday",
      performers: [
        {
          subject: ACTOR,
          body,
          yaw: 0,
          at: { x: 0, y: 0, z: 0 },
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: AutoMovieMotionHumanChain.subject(ACTOR).play({
        name: "gesture",
        template: AutoMovieMotionHumanEveryday.gesture,
        params,
      }).node,
    });
  }

  /**
   * The wave's transport rates and the shoulder level of the displayed stop palm.
   *
   * Scenarios:
   *
   * 1. A wave of either hand keeps its 1.2 s stroke and transports the hand
   *    and forearm at up to 2.5 m/s, including with seeded variation.
   * 2. A stop palm of either hand faces forward at the displayed shoulder height.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The rendered wave transports the hand continuously, and the stop palm reaches shoulder level.
   * @evidence contracts/development/testing.md#behavioral-verification Samples the wave and stop through their motion entry points and reads the displayed positions from pose evaluation.
   * @evidence contracts/development/testing.md#independent-expectations Successive world positions determine the wave's transport rates, and the posed shoulder supplies an independent height for the stop palm.
   */
  test("The wave's transport rates and the shoulder level of the displayed stop palm", () => {
    const { body }: FamilyCaseKit.IBody = FamilyCaseKit.body("m-average");
    for (const side of ["right", "left"] as const) {
      const wave: AutoMovieMotionHumanPerformance = perform(body, {
        kind: "wave",
        hand: side,
        ...(side === "right"
          ? {}
          : { manner: { variation: 0.5, consistency: 0.5 } }),
      });
      const start: number = FamilyCaseKit.event(wave, "strokeStart");
      const end: number = FamilyCaseKit.event(wave, "strokeEnd");
      const retract: number = FamilyCaseKit.event(wave, "retract");
      const bones = wave.bones(ACTOR);
      assert.ok((() => Math.abs(end - start - 1.2) < 1e-9)(), `${side} wave retains its stroke`);
      for (const joint of ["LowerArm", "Hand"] as const) {
        const bone = `${side}${joint}` as const;
        const step = 1 / 120;
        function at(t: number) {
          return bones(t)[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
        }
        for (const [a, b] of [
          [0, start],
          [retract, wave.end],
        ] as const) {
          let peak: number = 0;
          for (let t: number = a; t + step <= b + 1e-9; t += step)
            peak = Math.max(
              peak,
              AutoMovieEngineVector3.distance(at(t), at(t + step)) / step,
            );
          assert.ok((() => peak <= WAVE_TRANSPORT_SPEED)(), `${bone} transport stays within its rate`);
        }
      }
      stopPalm(body, side);
    }
  });

  /**
   * A fist pump closes the hand and raises the wrist above the shoulder on
   * each pump.
   *
   * Scenarios, the right hand pumping three times on an m-average body:
   *
   * 1. At the stroke's middle the middle finger's distal joint lies nearer
   *    the wrist than its knuckle: the finger is folded into a fist.
   * 2. In each third of the stroke the wrist drops and then rises at least a
   *    tenth of the arm, to above the shoulder.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Samples the pump through the gesture entry point and reads the posed bones.
   * @evidence contracts/development/testing.md#independent-expectations The posed shoulder and finger joints give the heights and distances the stroke is checked against.
   */
  test("A fist pump closes the hand and raises the wrist above the shoulder on each pump", () => {
    const { body }: FamilyCaseKit.IBody = FamilyCaseKit.body("m-average");
    const count: number = 3;
    const drop: number = 0.2;
    const take: AutoMovieMotionHumanPerformance = perform(body, {
      kind: "fistPump",
      hand: "right",
      count,
      pump: {
        place: {
          at: { height: "eye", lateral: "shoulder", distance: "near" },
          nudge: { forward: 0.2 },
        },
        drop,
      },
    });
    const start: number = FamilyCaseKit.event(take, "strokeStart");
    const end: number = FamilyCaseKit.event(take, "strokeEnd");
    const bones = take.bones(ACTOR);
    function at(t: number, bone: keyof typeof AutoMovieEngineBoneIndex) {
      return bones(t)[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
    }

    const mid: number = (start + end) / 2;
    const wrist: IAutoMovieVector3 = at(mid, "rightHand");
    assert.ok(
      AutoMovieEngineVector3.distance(at(mid, "rightMiddleDistal"), wrist) <
        AutoMovieEngineVector3.distance(at(mid, "rightMiddleProximal"), wrist),
      "the middle finger folds back toward the wrist",
    );

    const arm: number = body.measure.upperArm + body.measure.forearm;
    const step: number = 1 / 240;
    for (let k: number = 0; k < count; ++k) {
      const a: number = start + ((end - start) * k) / count;
      const b: number = start + ((end - start) * (k + 1)) / count;
      let low: number = Infinity;
      let trough: number = a;
      for (let t: number = a; t <= b + 1e-9; t += step) {
        const y: number = at(t, "rightHand").y;
        if (y < low) {
          low = y;
          trough = t;
        }
      }
      let high: number = -Infinity;
      let crest: number = trough;
      for (let t: number = trough; t <= b + 1e-9; t += step) {
        const y: number = at(t, "rightHand").y;
        if (y > high) {
          high = y;
          crest = t;
        }
      }
      // The stroke's window tapers the first and last pumps, so each is held
      // to half the authored drop.
      assert.ok(
        high - low >= 0.5 * drop * arm,
        `pump ${k + 1} rises ${((high - low) * 1000).toFixed(1)} mm`,
      );
      assert.ok(
        high > at(crest, "rightUpperArm").y,
        `pump ${k + 1} lifts the wrist above the shoulder`,
      );
    }
  });
});

describe("everyday look plan", () => {
  /**
   * A look plans its gaze onto the target, and an uncued look outside the
   * attended field is refused beside its cued twin.
   *
   * The look's events are its contract: `gazeOn` when the eyes reach the
   * target and `settled` when the head and trunk end their turn; a cue delays
   * the shift by a simple reaction to its sense. Take-wide verdicts belong to
   * the bake and the e2e template (#5009).
   *
   * Scenarios, the public `look` prepared for a performer at the origin
   * facing +Z on an m-average body:
   *
   * 1. A point 0.6 m right of the heading and 2 m ahead (17 degrees off it):
   *    the eyes reach it after the start, and the head and trunk settle no
   *    earlier, within the look.
   * 2. A point behind the performer (180 degrees off the heading) is refused on
   *    `yaw` beyond the attended field without a cue, and admitted with
   *    `cue: "seen"`, whose gaze lands later than the look ahead's: the
   *    reaction and the half turn come first.
   */
  test("plans the gaze onto the target, and refuses an uncued look outside the attended field beside its cued twin", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const look = (params: IAutoMovieMotionHumanLook.IParams): IAutoMovieMotionHumanPrepared =>
      requireMotionValue(AutoMovieMotionHumanEveryday.look(motionActionContext(body, params)));
    const at = (prepared: IAutoMovieMotionHumanPrepared, name: string): number => {
      const event: IAutoMovieMotionEvent | undefined = prepared.events.find(
        (candidate: IAutoMovieMotionEvent): boolean => candidate.name === name,
      );
      assert.ok(event !== undefined, `the look declares ${name}`);
      return event.time;
    };

    // 1. The gaze lands, then the head and trunk settle, inside the look.
    const ahead: IAutoMovieMotionHumanPrepared = look({
      target: { kind: "point", at: { x: -0.6, y: 1.6, z: 2 }, frame: "world" },
    });
    assert.ok(
      0 < at(ahead, "gazeOn") &&
        at(ahead, "gazeOn") <= at(ahead, "settled") &&
        at(ahead, "settled") <= ahead.end,
      "the eyes reach the point ahead, then the head and trunk settle, within the look",
    );

    // 2. Refused behind without a cue, admitted with one, landing later.
    const behind: IAutoMovieMotionHumanLook.IParams["target"] = {
      kind: "point",
      at: { x: 0, y: 1.6, z: -2 },
      frame: "world",
    };
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanEveryday.look(motionActionContext<IAutoMovieMotionHumanLook.IParams>(body, { target: behind })),
    );
    assert.ok(refused.kind === "parameter" &&
        refused.axis === "yaw" &&
        refused.feasible?.kind === "range" &&
        refused.feasible.minimum === -60 &&
        refused.feasible.maximum === 60, "uncued look behind exceeds the admitted yaw range");
    const cued: IAutoMovieMotionHumanPrepared = look({ target: behind, cue: "seen" });
    assert.ok(
      at(cued, "gazeOn") > at(ahead, "gazeOn"),
      "the cued look behind lands its gaze after the look ahead's",
    );
  });
});

describe("perform mutual gaze", () => {
  /** How far each gaze may miss the other's face, degrees. */
  const MISS: number = 3;

  /**
   * Two performers who look at each other's face at once each see the other
   * through the other's modifier stages before their own look (A3 §2.16d): the
   * performance evaluates a look that reads a partner whose own look reads it
   * back, the reads end, and both gazes land.
   *
   * Two standing performers 2 m apart, the second 0.7 m to the first's left so
   * each must turn to the other, look at each other's face from the start.
   *
   * Scenarios:
   *
   * 1. The take plays: both performers' postures and bones are read at every
   *    tenth of a second over the looks.
   * 2. Once both looks have settled, each performer's eyes point at the other's
   *    displayed face within 3 degrees. The cap leaves out the partner's own
   *    head aim, which moves the face by a few millimetres at 2 m, far inside
   *    3 degrees.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the two looks at each other, the offset that makes each turn, the play and the landing.
   * @evidence contracts/development/testing.md#behavioral-verification Plans two stock looks at each other in one performance and reads the displayed eye bones and the face site.
   * @evidence contracts/development/testing.md#independent-expectations Each eye's line is its bone's forward axis; the face is where the performance displays the other's face, so a landing within 3 degrees is the look's own aim.
   */
  test("Two performers who look at each other's face at once each see the other through the other's modifier stages before their own look (A3 §2.16d): the performance evaluates a look that reads a partner whose own look reads it back, the reads end, and both gazes land", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const look = (subject: string, partner: string, anchor: string) =>
      AutoMovieMotionHumanChain.subject(subject).play({
        name: "look",
        anchor,
        template: AutoMovieMotionHumanEveryday.look,
        params: {
          target: { kind: "person", subject: partner, region: "face" },
          duration: 1.4,
        },
      });
    const a = look("a", "b", "seeA");
    const b = look("b", "a", "seeB");
    const performance: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "mutual-gaze",
        performers: [
          {
            subject: "a",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
          {
            subject: "b",
            body,
            at: { x: 0.7, y: 0, z: 2 },
            yaw: 180,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [],
        composition: a.with(b).node,
      });

    // 1. It plays.
    const readers = ["a", "b"].map((subject) => ({
      posture: performance.posture(subject),
      bones: performance.bones(subject),
    }));
    let read: number = 0;
    for (let tenth: number = 0; tenth <= 14; ++tenth)
      for (const { posture, bones } of readers) {
        posture(tenth / 10);
        bones(tenth / 10);
        ++read;
      }
    assert.ok(read === 30, "the take plays");

    // 2. Both gazes land.
    const settled: number = Math.max(
      requireHumanValidation(performance.time({ of: "seeA", event: "settled" })),
      requireHumanValidation(performance.time({ of: "seeB", event: "settled" })),
    );
    const [aBones, bBones] = readers.map(({ bones }) => bones(settled));
    const miss = (bones: IAutoMovieResolvedBones, partner: IAutoMovieResolvedBones): number => {
      // The other's face: its region's point on the bone it rides, posed.
      const region = body.surfaces.regions.face;
      const carrier: IAutoMovieResolvedBone = partner[AutoMovieEngineBoneIndex[region.bone]]!;
      const face: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        carrier.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(
          carrier.worldRotation,
          region.point,
        ),
      );
      let most: number = 0;
      for (const eye of ["leftEye", "rightEye"] as const) {
        const bone: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[eye]]!;
        const line: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          bone.worldRotation,
          { x: 0, y: 0, z: 1 },
        );
        const want: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
          AutoMovieEngineVector3.subtract(face, bone.worldPosition),
        );
        most = Math.max(
          most,
          (Math.acos(
            Math.min(1, Math.max(-1, AutoMovieEngineVector3.dot(line, want))),
          ) *
            180) /
            Math.PI,
        );
      }
      return most;
    };
    assert.ok(miss(aBones!, bBones!) < MISS && miss(bBones!, aBones!) < MISS, "each gaze lands on the other's face");
  });
});

describe("actions stand take", () => {
  /**
   * A stand holds for its authored seconds, and refuses a hold that is not
   * positive on its `hold` parameter.
   *
   * Scenarios, a performer at the origin facing +Z on an m-average body:
   *
   * 1. A stand of 1.2 s plays one `stand` segment 1.2 s long.
   * 2. A stand of 0 s is refused as a `parameter` on `hold`.
   * 3. One occupied hand keeps its grip while the free arm still settles.
   * 4. Two occupied hands keep both grips while both feet remain planted.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names duration, refusal and the loaded stands.
   * @evidence contracts/development/testing.md#behavioral-verification Plays quiet stand with one and two held props and reads the motion tracks and displayed wrist-relative placements.
   * @evidence contracts/development/testing.md#independent-expectations A rigid grip preserves the prop transform measured in the opening displayed wrist frame within the film's site and attitude tolerances.
   */
  test("A stand holds for its authored seconds, and refuses a hold that is not positive on its `hold` parameter", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const take = (
      hold: number,
      props: IAutoMovieMotionHumanProp[] = [],
    ): AutoMovieMotionHumanPerformance =>
      new AutoMovieMotionHumanPerformance({
        seed: "stand-take",
        performers: [
          {
            subject: "a",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props,
        composition: AutoMovieMotionHumanChain.subject("a").play({
          name: "stand",
          template: AutoMovieMotionHumanEveryday.stand,
          params: { hold },
        }).node,
      });

    const held: readonly IAutoMovieMotionHumanSegment[] = take(1.2).segments("a");
    assertDeepClose(held.map((segment: IAutoMovieMotionHumanSegment) => [
        segment.name,
        Math.round((segment.end - segment.entryTime) * 1e6) / 1e6,
      ]), [["stand", 1.2]], "stand segment");

    const refused = take(0).errors[0];
    assert.deepStrictEqual([refused?.kind, refused?.axis], ["parameter", "hold"], "zero hold refused");

    const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
    const props: IAutoMovieMotionHumanProp[] = sides.map(
      (side): IAutoMovieMotionHumanProp => ({
        ...AutoMovieMotionHumanObject.prop(
          `${side}-ball`,
          requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({ kind: "tennis" })),
          {
            type: "floor",
            at: { x: side === "left" ? 0.2 : -0.2, y: 0.9, z: 0.4 },
            yaw: 0,
          },
        ),
        held: { subject: "a", side, site: "grip" },
      }),
    );
    for (const loads of [props.slice(1), props]) {
      const performance: AutoMovieMotionHumanPerformance = take(1.2, loads);
      const segment: IAutoMovieMotionHumanSegment = performance.segments("a")[0]!;
      assert.deepStrictEqual(segment.motion.tracks.flatMap((track) =>
          track.type === "joint" && /^(left|right)UpperArm$/.test(track.bone)
            ? [track.bone]
            : [],
        ), loads.length === 1 ? ["leftUpperArm"] : [], "the quiet posture only drives free arms");
      assert.deepStrictEqual(segment.motion.contacts.map(({ part, kind }) => [part, kind]), [
          ["leftFoot", "plant"],
          ["rightFoot", "plant"],
        ], "both feet stay planted while carrying");
      for (const load of loads) {
        const hand = `${load.held!.side}Hand` as const;
        const wristAt: (t: number) => IAutoMovieResolvedBones = performance
          .preparePerformer("a")
          .prepareBones([hand]);
        const propAt: (t: number) => IAutoMovieRigidTransform = performance.prop(
          load.subject,
        );
        function relative(t: number): IAutoMovieRigidTransform {
          const wrist: IAutoMovieResolvedBone =
            wristAt(t)[AutoMovieEngineBoneIndex[hand]]!;
          return AutoMovieEngineRigidTransform.prepareRelative({
            position: wrist.worldPosition,
            rotation: wrist.worldRotation,
          })(propAt(t));
        }
        const opener: IAutoMovieRigidTransform = relative(0);
        for (const t of [0.19, 0.65, 1.2]) {
          const shown: IAutoMovieRigidTransform = relative(t);
          assert.ok(AutoMovieEngineVector3.distance(opener.position, shown.position) <=
              AutoMovieEngineFilmTolerance.SITE &&
              AutoMovieEngineQuaternion.angle(opener.rotation, shown.rotation) <=
                (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180, `${load.subject} keeps its grip at ${t} s`);
        }
      }
    }
  });
});
