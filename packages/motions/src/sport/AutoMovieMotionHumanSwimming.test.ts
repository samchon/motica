import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSwimImmersed,
  IAutoMovieVector3,
} from "@automovie/interface";

import { FamilyCaseKit } from "../executable/cases/FamilyCaseKit";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanSwimming,
} from "../index";
import {
  humanFrameForward,
} from "../internal/floor-support/crawl/humanFrameForward";
import {
  prepareSurfaceSwim,
} from "../internal/surface-swim/prepareSurfaceSwim";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";

describe("sport swim supine clearance", () => {
  const ACTOR = "a";

  const CLEARANCE = 0.02;

  const SEED = "supine clearance";

  // The trained two-level timing law (Wing and Kristofferson 1973): the
  // coefficient of variation and the motor term at the smoothstep 20/27 of the
  // trained level, between 7 % and 2.5 % and between 25 ms and 10 ms.
  const CV: number = 0.07 + (0.025 - 0.07) * (20 / 27);

  const MOTOR: number = 0.025 + (0.01 - 0.025) * (20 / 27);

  /**
   * Surface backstroke and floating keep the mouth above the water across a
   * cycle.
   *
   * Scenarios:
   *
   * 1. Two backstroke cycles travel head-first at the authored distance per cycle.
   * 2. Two float cycles hold the initial position. Both bouts keep the same
   *    minimum breathing clearance, keep the hips submerged and publish no
   *    support contacts.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Defines open-water contact absence, mouth clearance and root travel during backstroke and float across body fixtures.
   * @evidence contracts/development/testing.md#behavioral-verification Plays two complete cycles of each mode on six stored rigs at two water levels and samples resolved mouth and hips at a 240 Hz grid.
   * @evidence contracts/development/testing.md#independent-expectations The two-level timing law bounds the performed cycle near the authored one, and stroke two falls at one period. The minimum measured clearance equals 20 mm, hips remain more than 30 mm submerged, and the full root path follows the specified backward speed for backstroke and stays fixed for float.
   */
  test("Surface backstroke and floating keep the mouth above the water across a cycle", () => {
    for (const [id, yaw, water] of [
      ["m-average", 0, 0.8],
      ["m-short", -25, 1.2],
      ["m-large", 30, 0.8],
      ["f-average", 95, 1.2],
      ["f-small", -80, 0.8],
      ["f-tall", 0, 1.2],
    ] as const) {
      const { body }: FamilyCaseKit.IBody = FamilyCaseKit.body(id);
      const mouth = body.surfaces.regions.mouth;
      for (const [kind, nominal, authored] of [
        ["backstroke", 1.4, 1],
        ["float", 2, 0],
      ] as const) {
        const take: AutoMovieMotionHumanPerformance =
          new AutoMovieMotionHumanPerformance({
            seed: SEED,
            performers: [
              {
                subject: ACTOR,
                body,
                yaw,
                at: { x: 0.5, y: 0, z: -0.2 },
                proficiency: { type: "level", level: "trained" },
              },
            ],
            composition: AutoMovieMotionHumanChain.subject(ACTOR).play({
              name: "swim",
              anchor: "bout",
              template: prepareSurfaceSwim,
              params: { kind, water, count: 2 },
            }).node,
          });
        // A trained swimmer's two cycles at one rate: each the stroke's
        // authored cycle varied by the two-level timing law, so within four
        // spreads of it, and the hips cover one cycle's distance in one cycle.
        const period: number = take.end / 2;
        const speed: number = (authored * nominal) / period;
        const spread: number = Math.sqrt(MOTOR ** 2 + (CV * nominal) ** 2);
        const segment = take.segments(ACTOR)[0]!;
        assert.ok((() =>
            Math.abs(period - nominal) < 4 * spread &&
            Math.abs(requireMotionValue(take.time({ of: "bout", event: "stroke2" })) - period) < 1e-9 &&
            segment.motion.contacts.length === 0)(), `${id} ${kind} clock and open water`);

        const frames = take.bones(ACTOR);
        const start = frames(0);
        const direction = humanFrameForward(yaw);
        const hip = start[AutoMovieEngineBoneIndex.hips]!.worldPosition;
        const steps: number = Math.ceil(take.end * 240);
        let clearance: number = Infinity;
        let hipDepth: number = Infinity;
        let drift: number = 0;
        for (let i: number = 0; i <= steps; ++i) {
          const t: number = (take.end * i) / steps;
          const display = frames(t);
          const head = display[AutoMovieEngineBoneIndex[mouth.bone]]!;
          const lips: IAutoMovieVector3 = AutoMovieEngineVector3.add(
            head.worldPosition,
            AutoMovieEngineQuaternion.rotateVector(
              head.worldRotation,
              mouth.point,
            ),
          );
          clearance = Math.min(clearance, lips.y - water);
          const moved: IAutoMovieVector3 =
            display[AutoMovieEngineBoneIndex.hips]!.worldPosition;
          hipDepth = Math.min(hipDepth, water - moved.y);
          const expected: IAutoMovieVector3 = AutoMovieEngineVector3.add(
            hip,
            AutoMovieEngineVector3.scale(direction, -speed * t),
          );
          drift = Math.max(
            drift,
            AutoMovieEngineVector3.distance(moved, expected),
          );
        }
        assert.ok((() =>
            Math.abs(clearance - CLEARANCE) < 1e-6 &&
            hipDepth > 0.03 &&
            drift < 1e-6)(), `${id} ${kind} breathes throughout both cycles`);
      }
    }
  });
});

describe("sport butterfly template plan", () => {
  /**
   * Keep the butterfly's measured arm and kick cues on the bout clock.
   *
   * Scenarios:
   *
   * 1. Run two V50 cycles at an occurrence offset of 3 s. Check the numbered
   *    cues, then the immersed finish and its cut with no dry contacts.
   * 2. Replay the cue clock with another seed. Sample the first kick at the
   *    same phase in both cycles and reverse the sampling order.
   * 3. Admit one cycle and refuse a dry entry, either occupied hand, zero
   *    cycles and a tempo adjacent to the admitted 1.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the measured cues, replay and entry refusals.
   * @evidence contracts/development/testing.md#behavioral-verification A stored swimmer and public template and evaluator expose the clock, cut, contacts and pose.
   * @evidence contracts/development/testing.md#independent-expectations Chollet et al. fix the cadence, beat positions and two bilateral kicks. The in-place bout repeats the same position and pose at the same phase.
   */
  test("Keep the butterfly's measured arm and kick cues on the bout clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: AutoMovieMotionHumanSwimming.IButterfly = {
      cycles: 2,
      water: 0.8,
    };
    const options: motionActionContext.IOptions = {
      posture: {
        root: { x: 0, y: 0.8, z: 0 },
        yaw: 0,
        pitch: 0,
        roll: 0,
        joints: body.relaxed,
        limbs: {},
      },
      base: { kind: "immersed" },
      supports: [],
      tempo: 1,
      offset: 3,
    };
    // Chollet et al. (2006), Tables 1 to 3, V50.
    const period: number = 60 / 53.3;
    const beats = [
      ["stroke", 0],
      ["armEntry", 0],
      ["kickDown1_", 0.01],
      ["kickUp1_", 0.182],
      ["armPull", 0.263],
      ["kickDown2_", 0.478],
      ["armPush", 0.507],
      ["kickUp2_", 0.704],
      ["armRecovery", 0.728],
    ] as const;
    for (const seed of ["one", "two"]) {
      let waterReads: number = 0;
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanSwimming.butterfly(
          motionActionContext(
            body,
            {
              cycles: params.cycles,
              get water(): number {
                waterReads++;
                return params.water;
              },
            },
            { ...options, seed },
          ),
        ));
      assert.deepStrictEqual(plan.events.map(({ name }) => name), [
          ...beats.map(([name]) => `${name}1`),
          ...beats.map(([name]) => `${name}2`),
          "relax",
        ], "all cue names");
      for (const cycle of [0, 1])
        for (const [name, share] of beats)
          assert.ok(nclose(
              plan.events.find((event) => event.name === `${name}${cycle + 1}`)!.time,
              (cycle + share) * period,
              1e-9,
            ), `${name} at V50, cycle ${cycle + 1}`);
      assert.ok(nclose(plan.end, 2 * period, 1e-9), "relax ends the bout");
      assert.ok(nclose(plan.events.at(-1)!.time, 2 * period, 1e-9), "relax event is at the end");
      assert.deepStrictEqual(plan.ends?.kind, "immersed", "immersed finish");
      assert.deepStrictEqual(plan.contacts, [], "no dry contact");
      assert.deepStrictEqual(plan.family, "swim", "surface action family");
      assert.deepStrictEqual(plan.interrupts.swim?.[0]?.window, { start: "relax", end: 1 }, "next stroke can enter at relax");
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
      const first: number = 0.01 * period;
      const bent: IAutoMovieMotionHumanPosture = read(period + first, []);
      const extended: IAutoMovieMotionHumanPosture = read(0.182 * period, []);
      const replayed: IAutoMovieMotionHumanPosture = read(first, []);
      for (const knee of ["leftLowerLeg", "rightLowerLeg"] as const) {
        assert.ok(bent.joints[knee]![0] > extended.joints[knee]![0], `${knee} extends during the first undulation`);
        assert.ok(nclose(bent.joints[knee]![0], replayed.joints[knee]![0]), `${knee} repeats at the next cycle's same phase`);
      }
      assert.ok(vclose(bent.root, replayed.root), "the repeated phase keeps its in-place root");
      assert.deepStrictEqual(waterReads, 1, "sampling does not reread the water plane");
    }
    const one: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanSwimming.butterfly(
      motionActionContext(body, { ...params, cycles: 1 }, options),
    ));
    assert.ok(nclose(one.end, period, 1e-9), "one cycle is admitted");
    for (const [cycles, overrides, kind, axis] of [
      [1, { base: { kind: "standing" } }, "base", "base"],
      [1, { holds: { left: "prop" } }, "affordance", "leftHand"],
      [1, { holds: { right: "prop" } }, "affordance", "rightHand"],
      [0, {}, "parameter", "cycles"],
      [1, { tempo: 1.01 }, "parameter", "tempo"],
    ] as const) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanSwimming.butterfly(
            motionActionContext(
              body,
              { ...params, cycles },
              { ...options, ...overrides },
            ),
      ));
      assert.deepStrictEqual([refusal.kind, refusal.axis], [kind, axis], `refuses ${axis}`);
    }
  });
});

describe("sport swim immersed", () => {
  /**
   * Place the immersed swimming template's events on its authored clock.
   *
   * Scenarios:
   * 1. Float supine with no rigid supports and an `afloat` cue at entry.
   * 2. Place a breaststroke on a shorter clock, retaining its start and end cues
   *    with different tempo and seed inputs.
   * 3. Refuse dry entry, a hand in use, an impossible trim and invalid timing,
   *    water density or stroke speed.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names both modes, their action seconds and the covered refusal axes.
   * @evidence contracts/development/testing.md#behavioral-verification Plans the two modes through the exported swimming template.
   * @evidence contracts/development/testing.md#independent-expectations The authored duration, mode and entry inputs set the expected event seconds and support decisions directly.
   */
  test("Place the immersed swimming template's events on its authored clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const water = { surface: 1.2, density: 1_500 };
    const duration: number = 0.83;
    const posture: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: 1, z: 0 },
      yaw: 0,
      pitch: -90,
      roll: 0,
      joints: body.relaxed,
      limbs: {},
    };
    const options: motionActionContext.IOptions = {
      posture,
      base: { kind: "immersed" },
      supports: [],
    };
    const params: IAutoMovieMotionHumanSwimImmersed = { duration, water };
    const float: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanSwimming.immersed(
      motionActionContext(body, params, options),
    ));
    assert.equal(float.end, duration);
    assert.equal(float.ends?.kind, "immersed");
    assert.equal(float.contacts.length, 0);
    assert.equal(float.events.find(({ name }) => name === "afloat")?.time, 0);

    const stroke: IAutoMovieMotionHumanSwimImmersed = {
      ...params,
      stroke: "breaststroke",
      speed: 0,
    };
    const prone = { ...options, posture: { ...posture, pitch: 90 } };
    const active: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanSwimming.immersed(
      motionActionContext(body, stroke, { ...prone, seed: "stroke", tempo: 1.5 }),
    ));
    assert.equal(active.end, duration);
    assert.equal(active.ends?.kind, "immersed");
    assert.equal(active.contacts.length, 0);
    assert.equal(active.events.find(({ name }) => name === "stroke1")?.time, 0);
    assert.equal(
      active.events.find(({ name }) => name === "relax")?.time,
      duration,
    );

    for (const [input, entry, axis] of [
      [params, { ...options, base: { kind: "standing" } }, "base"],
      [params, { ...options, holds: { left: "prop" } }, "leftHand"],
      [{ ...params, water: { ...water, density: 1 } }, options, "water.density"],
      [{ ...params, water: { ...water, density: 0 } }, options, "water.density"],
      [{ ...params, duration: 0 }, options, "duration"],
      [{ ...params, speed: -0.01 }, options, "speed"],
      [{ ...stroke, speed: 0.01 }, prone, "speed"],
    ] as const satisfies readonly [
      IAutoMovieMotionHumanSwimImmersed, motionActionContext.IOptions, string,
    ][]) {
      assert.ok(((error) => error.axis === axis)(readMotionFinding(AutoMovieMotionHumanSwimming.immersed(motionActionContext(body, input, entry)))));
    }
  });
});
