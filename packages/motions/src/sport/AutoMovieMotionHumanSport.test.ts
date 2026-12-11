import assert from "node:assert/strict";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeRacket,
  AutoMovieArchetypeSphericalBall,
  AutoMovieArchetypeTable,
} from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAthletics,
  IAutoMovieMotionHumanBaseball,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanForehand,
  IAutoMovieMotionHumanHeader,
  IAutoMovieMotionHumanKickBall,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanRacket,
  IAutoMovieMotionHumanRelayPass,
  IAutoMovieMotionManner,
  IAutoMovieMotionTarget,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanBody,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanDefaults,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFoot,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanReach,
  AutoMovieMotionHumanSport,
  AutoMovieMotionHumanVariation,
} from "../index";
import { prepareHumanFootOffset } from "../internal/jump/prepareHumanFootOffset";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { variationBand } from "../internal/test/motions/variationBand";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

describe("AutoMovieMotionHumanSport", () => {
  let body: Promise<IAutoMovieMotionHumanBody> | undefined;
  function fixture(): Promise<IAutoMovieMotionHumanBody> {
    return (body ??= humanFixtureBody("m-average"));
  }

  /**
   * A step vault uses the named fixture and preserves the support order.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The supported vault and the skewed approach are distinguished by their fixture frame and expected cues.
   * @evidence contracts/development/testing.md#behavioral-verification The public template prepares a raised top and exposes its authored support window, exit and rejection.
   * @evidence contracts/development/testing.md#independent-expectations A grounded step vault goes from palm to opposite foot to crossing foot to the standing exit, and a skewed top cannot supply that plan.
   */
  test("step-vaults a level top with the selected palm and refuses a skewed top", async () => {
    const performer: IAutoMovieMotionHumanBody = await fixture();
    const table = requireArchetypeFixture(AutoMovieArchetypeTable.create({ kind: "coffee" }));
    const params = {
      kind: "vault",
      over: { prop: "vault", point: "top" },
      hand: "right",
    } as const;
    function plan(yaw: number): ReturnType<typeof AutoMovieMotionHumanSport.parkourVault> {
      return AutoMovieMotionHumanSport.parkourVault(
        motionActionContext(performer, params, {
          props: [AutoMovieMotionHumanObject.prop("vault", table, {
            at: { x: 0, y: 0, z: 0.65 },
            yaw,
            fixed: true,
          })],
        }),
      );
    }
    const vault: IAutoMovieMotionHumanPrepared = requireMotionValue(plan(0));
    const cues: readonly string[] = [
      "palmBearing",
      "stepBearing",
      "throughLanded",
      "vaultStood",
    ];
    assert.deepEqual(
      vault.events.filter(({ name }) => cues.includes(name)).map(({ name }) => name),
      cues,
    );
    assert.equal(vault.decisive, "vaultStood");
    assert.ok(
      vault.contacts.some(({ part, support }) =>
        part === "rightHand" && support.kind === "prop" && support.subject === "vault",
      ),
    );
    const skewed = plan(45);
    assert.equal(skewed.success, false);
    assert.ok(skewed.errors.some(({ kind, axis }) => kind === "affordance" && axis === "surface.point"));
  });

  /**
   * Asserts a ball strike refuses a target on the floor under the ball's
   * centre on `target`, carrying the authored target as the refusal's value.
   */
  function refusesTargetOver(
    centre: IAutoMovieVector3,
    strike: (target: IAutoMovieMotionTarget) => ReturnType<typeof AutoMovieMotionHumanSport.kickBall>,
  ): void {
    const over: IAutoMovieMotionTarget = {
      kind: "point",
      frame: "world",
      at: { x: centre.x, y: 0, z: centre.z },
    };
    const refused: ReturnType<typeof strike> = strike(over);
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(refused);
    assert.deepEqual([finding.kind, finding.axis, refused.value], ["parameter", "target", null]);
    assert.equal(finding.value, over);
  }

  test("refuses an implement address or split step with no authored setup", async () => {
    const performer: IAutoMovieMotionHumanBody = await fixture();
    for (const kind of ["readyPosition", "splitStep", "golfAddress"] as const) {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanSport.racket(
          motionActionContext<IAutoMovieMotionHumanRacket.IParams>(performer, { kind }),
        ),
      );
      assert.equal(finding.kind, "parameter");
      assert.equal(finding.axis, kind === "splitStep" ? "split" : "address");
    }
  });

  /**
   * The two feet leave together and establish the promised wider stance.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The durations and lateral sole displacements express a single small hop.
   * @evidence contracts/development/testing.md#behavioral-verification The public split-step row prepares a two-foot takeoff and wider landing.
   * @evidence contracts/development/testing.md#independent-expectations The two authored clocks fix takeoff at 0.5 s and reception at 0.68 s.
   */
  test("opens the stance on a two-foot hop before receiving weight", async () => {
    const performer = await fixture();
    const context = motionActionContext(performer, {});
    const sole = (side: "left" | "right", x: number): IAutoMovieMotionFrameTarget => {
      const { target } = AutoMovieMotionHumanFoot.entryContact(context, side);
      return {
        type: "offset",
        of: target,
        transform: { position: { x, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      };
    };
    const upright = { yaw: 0, pitch: 0, roll: 0, lift: 0, joints: {} };
    const sink = {
      ...upright,
      pitch: 20,
      joints: {
        leftUpperLeg: [60, 0, 0], rightUpperLeg: [60, 0, 0],
        leftLowerLeg: [90, 0, 0], rightLowerLeg: [90, 0, 0],
        leftFoot: [30, 0, 0], rightFoot: [30, 0, 0],
      },
    } as const;
    const hop: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanSport.racket({
      ...context,
      params: {
        kind: "splitStep",
        split: {
          feet: { left: sole("left", 0.05), right: sole("right", -0.05) },
          dip: { seconds: 0.3, posture: sink },
          takeoff: { seconds: 0.2, posture: upright },
          flight: { seconds: 0.18, posture: upright },
          absorb: { seconds: 0.2, posture: sink },
          settle: { seconds: 0.3, posture: upright },
        },
      },
    }));
    assert.equal(hop.decisive, "touchdown");
    assert.equal(hop.events.find(({ name }) => name === "takeoff")?.time, 0.5);
    const touchdown = hop.events.find(({ name }) => name === "touchdown");
    assert.ok(touchdown && Math.abs(touchdown.time - 0.68) < 1e-12);
  });

  /**
   * The public ready, address and batting templates play an authored stance.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The examples name the three public setups and the stance and hand cues they share.
   * @evidence contracts/development/testing.md#behavioral-verification Each caller prepares its action using the same input soles and paired hand targets.
   * @evidence contracts/development/testing.md#independent-expectations The authored second placement fixes the ready cue and the hold fixes the relaxation cue.
   */
  test("times rehearsed racket, golf and batting addresses from the authored footfalls", async () => {
    const performer: IAutoMovieMotionHumanBody = await fixture();
    const at = (x: number, y: number, z: number): IAutoMovieMotionFrameTarget => ({
      type: "world",
      transform: { position: { x, y, z }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    });
    const address: IAutoMovieMotionHumanRacket.IAddress = {
      feet: { left: at(0.22, 0, 0), right: at(-0.22, 0, 0) },
      step: [0.3, 0.65],
      recovery: 0.35,
      hands: { left: at(0.14, 1.05, 0.32), right: at(-0.14, 1.05, 0.32) },
    };
    const hold: number = 0.4;
    const played: IAutoMovieMotionHumanPrepared[] = [
      requireMotionValue(AutoMovieMotionHumanSport.racket(
        motionActionContext<IAutoMovieMotionHumanRacket.IParams>(performer, {
          kind: "readyPosition", address, hold,
        }),
      )),
      requireMotionValue(AutoMovieMotionHumanSport.racket(
        motionActionContext<IAutoMovieMotionHumanRacket.IParams>(performer, {
          kind: "golfAddress", address: { ...address, lean: 30 }, hold,
        }),
      )),
      requireMotionValue(AutoMovieMotionHumanSport.baseball(
        motionActionContext<IAutoMovieMotionHumanBaseball.IParams>(performer, {
          kind: "battingStance", address, hold,
        }),
      )),
    ];
    for (const motion of played) {
      const ready: number = motion.events.find(({ name }) => name === "ready")?.time ?? -1;
      const relax: number = motion.events.find(({ name }) => name === "relax")?.time ?? -1;
      assert.equal(motion.decisive, "ready");
      assert.ok(Math.abs(ready - address.step[1]) < 1e-9);
      assert.ok(Math.abs(relax - ready - hold) < 1e-9);
      assert.ok(Math.abs(motion.end - relax - address.recovery) < 1e-9);
    }
  });

  test("kicks a lying ball on the authored phases around the cited swing and refuses each documented input", async (): Promise<void> => {
    const performer: IAutoMovieMotionHumanBody = await fixture();
    const model = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({
      id: "ball",
      kind: "football",
    }));
    const [shape] = model.shapes();
    if (shape?.kind !== "sphere") throw new Error("Expected a football sphere");
    const foot: IAutoMovieVector3 =
      performer.rest[AutoMovieEngineBoneIndex.rightFoot]!;
    const toe: number =
      foot.z + prepareHumanFootOffset(performer, "right", "toe")().z;
    const centre: IAutoMovieVector3 = {
      x: foot.x,
      y: shape.radius,
      z: toe + 0.15 + shape.radius,
    };
    const ball: IAutoMovieMotionHumanProp = {
      subject: "ball",
      frame: {
        position: AutoMovieEngineVector3.subtract(
          centre,
          shape.transform.position,
        ),
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      affordances: model.affordances,
      shapes: model.shapes(),
      body: model.body,
    };
    const kick = (
      params: Partial<IAutoMovieMotionHumanKickBall.IParams>,
      props: readonly IAutoMovieMotionHumanProp[] = [ball],
    ): ReturnType<typeof AutoMovieMotionHumanSport.kickBall> =>
      AutoMovieMotionHumanSport.kickBall(
        motionActionContext<IAutoMovieMotionHumanKickBall.IParams>(
          performer,
          {
            ball: "ball",
            backswing: 0.3,
            followThrough: 0.15,
            recovery: 0.45,
            ...params,
          },
          { props },
        ),
      );
    // Timing: the authored backswing, the cited 0.1 s swing (Wesson 2002),
    // the authored follow-through and return.
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(kick({ speed: 20 }));
    const beats: [string, number][] = [
      ["ready", 0],
      ["strokeStart", 0.3],
      ["stroke", 0.4],
      ["strokeEnd", 0.55],
      ["relax", 1],
    ];
    for (const [name, time] of beats) {
      const event = prepared.events.find(
        (candidate) => candidate.name === name,
      );
      assert.ok(event !== undefined, `event ${name}`);
      assert.ok(Math.abs(event.time - time) < 1e-9, `${name} at ${time} s`);
    }
    assert.ok(Math.abs(prepared.end - 1) < 1e-9);
    assert.equal(prepared.decisive, "stroke");

    const refused = (
      params: Partial<IAutoMovieMotionHumanKickBall.IParams>,
      kind: string,
      axis: string,
      props?: readonly IAutoMovieMotionHumanProp[],
    ): void => {
      const refusal: ReturnType<typeof kick> = kick(params, props);
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(refusal);
      assert.deepEqual([finding.kind, finding.axis, refusal.value], [kind, axis, null], `${kind} on ${axis}`);
    };
    // Each refusal beside an admitted neighbour.
    for (const axis of ["backswing", "followThrough", "recovery"] as const) {
      refused({ [axis]: 0 }, "parameter", axis);
      assert.ok(requireMotionValue(kick({ [axis]: 0.05 })).end > 0, `${axis} admitted`);
    }
    refused({ speed: 0 }, "parameter", "speed");
    assert.ok(requireMotionValue(kick({ speed: 0.5 })).end > 0, "a slow launch admitted");
    refused({ lift: 1 }, "parameter", "lift");
    refused({ speed: 10, lift: -0.1 }, "parameter", "lift");
    assert.ok(requireMotionValue(kick({ speed: 10, lift: 0 })).end > 0, "a level launch admitted");
    refused({}, "affordance", "ball", [{ ...ball, shapes: [] }]);
    refusesTargetOver(centre, (target) => kick({ target }));
  });

  /**
   * A header meets the ball at the authored second and refuses each
   * documented input.
   *
   * Scenarios:
   *
   * 1. A football hangs before the forehead: the contact falls on the authored
   *    `impact` second and the authored recovery follows; `stroke` is
   *    decisive.
   * 2. Each refusal beside an admitted neighbour: a zero `impact`, `recovery`
   *    or `speed`, a lift without speed or below zero, a ball without a
   *    sphere, and a target over the ball, carried as the refusal's value.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the clock and each refusal's axis.
   * @evidence contracts/development/testing.md#behavioral-verification The public template is prepared on an in-memory standing entry and its events are read.
   * @evidence contracts/development/testing.md#independent-expectations The beats are the authored lengths.
   */
  test("heads a ball at the authored second and refuses each documented input", async (): Promise<void> => {
    const performer: IAutoMovieMotionHumanBody = await fixture();
    const model = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({
      id: "ball",
      kind: "football",
    }));
    const [shape] = model.shapes();
    if (shape?.kind !== "sphere") throw new Error("Expected a football sphere");
    const head: IAutoMovieVector3 =
      performer.rest[AutoMovieEngineBoneIndex.head]!;
    const centre: IAutoMovieVector3 = { x: head.x, y: head.y, z: head.z + 0.25 };
    const ball: IAutoMovieMotionHumanProp = {
      subject: "ball",
      frame: {
        position: AutoMovieEngineVector3.subtract(centre, shape.transform.position),
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      affordances: model.affordances,
      shapes: model.shapes(),
      body: model.body,
    };
    const header = (
      params: Partial<IAutoMovieMotionHumanHeader.IParams>,
      props: readonly IAutoMovieMotionHumanProp[] = [ball],
    ): ReturnType<typeof AutoMovieMotionHumanSport.header> =>
      AutoMovieMotionHumanSport.header(
        motionActionContext<IAutoMovieMotionHumanHeader.IParams>(
          performer,
          { ball: "ball", impact: 0.4, recovery: 0.5, ...params },
          { props },
        ),
      );
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(header({ speed: 8 }));
    for (const [name, time] of [
      ["ready", 0],
      ["stroke", 0.4],
      ["relax", 0.9],
    ] as const) {
      const event = prepared.events.find((candidate) => candidate.name === name);
      assert.ok(event !== undefined, `event ${name}`);
      assert.ok(Math.abs(event.time - time) < 1e-9, `${name} at ${time} s`);
    }
    assert.equal(prepared.decisive, "stroke");

    const refused = (
      params: Partial<IAutoMovieMotionHumanHeader.IParams>,
      kind: string,
      axis: string,
      props?: readonly IAutoMovieMotionHumanProp[],
    ): void => {
      const refusal: ReturnType<typeof header> = header(params, props);
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(refusal);
      assert.deepEqual([finding.kind, finding.axis, refusal.value], [kind, axis, null], `${kind} on ${axis}`);
    };
    for (const axis of ["impact", "recovery"] as const) {
      refused({ [axis]: 0 }, "parameter", axis);
      assert.ok(requireMotionValue(header({ [axis]: 0.3 })).end > 0, `${axis} admitted`);
    }
    refused({ speed: 0 }, "parameter", "speed");
    refused({ lift: 1 }, "parameter", "lift");
    refused({ speed: 8, lift: -0.1 }, "parameter", "lift");
    assert.ok(requireMotionValue(header({ speed: 8, lift: 0 })).end > 0, "a level launch admitted");
    refused({}, "affordance", "ball", [{ ...ball, shapes: [] }]);
    refusesTargetOver(centre, (target) => header({ target }));
  });

  /**
   * A forehand meets the ball at the authored second around the cited swing,
   * returns it along the level line to the target, and refuses each
   * documented input.
   *
   * Scenarios:
   *
   * 1. A held tennis racket and a tennis ball before the racket side: the
   *    backswing fills the time to the 0.26 s swing, the contact falls on the
   *    authored `impact` second, the swing runs on 0.065 s (Landlinger et al.
   *    2010) and the authored return follows.
   * 2. With `speed`, the ball leaves at the contact second along the level
   *    line toward the target at that speed.
   * 3. Each refusal beside an admitted neighbour: an `impact` at the swing's
   *    length, a zero `recovery` or `speed`, a lift without speed or below
   *    zero, a ball without a sphere, a racket the hand does not hold, and a
   *    target over the ball, carried as the refusal's value.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the clock, the launch and each refusal's axis.
   * @evidence contracts/development/testing.md#behavioral-verification The public template is prepared on an in-memory standing entry holding the racket, and its events and launch are read.
   * @evidence contracts/development/testing.md#independent-expectations The beats are the cited swing's and the authored lengths, and the launch heading is computed in the test from the ball and the target.
   */
  test("returns a live ball with the held racket at the authored second around the cited swing", async (): Promise<void> => {
    const performer: IAutoMovieMotionHumanBody = await fixture();
    const identity = { x: 0, y: 0, z: 0, w: 1 };
    const ballModel = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({
      id: "ball",
      kind: "tennis",
    }));
    const [shape] = ballModel.shapes();
    if (shape?.kind !== "sphere") throw new Error("Expected a tennis ball sphere");
    // Before the right side at the hips' height, within the arm and racket.
    const centre: IAutoMovieVector3 = { x: -0.75, y: 1, z: 0.45 };
    const ball: IAutoMovieMotionHumanProp = {
      subject: "ball",
      frame: {
        position: AutoMovieEngineVector3.subtract(centre, shape.transform.position),
        rotation: identity,
      },
      points: {},
      affordances: ballModel.affordances,
      shapes: ballModel.shapes(),
      body: ballModel.body,
    };
    const racketModel = requireArchetypeFixture(AutoMovieArchetypeRacket.create({
      id: "racket",
      kind: "tennis",
    }));
    const racket: IAutoMovieMotionHumanProp = {
      subject: "racket",
      frame: { position: { x: -0.3, y: 0.9, z: 0.2 }, rotation: identity },
      points: {},
      affordances: racketModel.affordances,
      shapes: racketModel.shapes(),
      body: racketModel.body,
    };
    const target: IAutoMovieVector3 = { x: centre.x, y: 0, z: 8 };
    const swing = (
      params: Partial<IAutoMovieMotionHumanForehand.IParams>,
      props: readonly IAutoMovieMotionHumanProp[] = [ball, racket],
      holds: { right?: string } = { right: "racket" },
    ): ReturnType<typeof AutoMovieMotionHumanSport.forehand> =>
      AutoMovieMotionHumanSport.forehand(
        motionActionContext<IAutoMovieMotionHumanForehand.IParams>(
          performer,
          {
            tool: "racket",
            ball: "ball",
            target: { kind: "point", frame: "world", at: target },
            impact: 0.5,
            recovery: 0.4,
            ...params,
          },
          {
            props,
            holds,
            carried: { right: { position: { x: 0, y: 0, z: 0 }, rotation: identity } },
          },
        ),
      );
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(swing({ speed: 9 }));
    const beats: [string, number][] = [
      ["ready", 0],
      ["strokeStart", 0.24],
      ["stroke", 0.5],
      ["contact", 0.5],
      ["strokeEnd", 0.565],
      ["relax", 0.965],
    ];
    for (const [name, time] of beats) {
      const event = prepared.events.find((candidate) => candidate.name === name);
      assert.ok(event !== undefined, `event ${name}`);
      assert.ok(Math.abs(event.time - time) < 1e-9, `${name} at ${time} s`);
    }
    assert.equal(prepared.decisive, "stroke");
    const launch = prepared.launches.find(({ prop }) => prop === "ball");
    assert.ok(launch !== undefined, "the ball is returned");
    assert.ok(Math.abs(launch.time - 0.5) < 1e-9, "it leaves at the contact");
    const { x, y, z } = launch.velocity;
    assert.ok(Math.abs(Math.hypot(x, z) - 9) < 1e-9, "at the authored speed");
    assert.ok(Math.abs(y) < 1e-12, "level without a lift");
    assert.ok(
      Math.abs(Math.atan2(x, z) - Math.atan2(target.x - centre.x, target.z - centre.z)) < 1e-9,
      "toward the target",
    );

    const refused = (
      params: Partial<IAutoMovieMotionHumanForehand.IParams>,
      kind: string,
      axis: string,
      props?: readonly IAutoMovieMotionHumanProp[],
      holds?: { right?: string },
    ): void => {
      const refusal: ReturnType<typeof swing> = swing(params, props, holds);
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(refusal);
      assert.deepEqual([finding.kind, finding.axis, refusal.value], [kind, axis, null], `${kind} on ${axis}`);
    };
    refused({ impact: 0.26 }, "parameter", "impact");
    assert.ok(requireMotionValue(swing({ impact: 0.3 })).end > 0, "a short backswing admitted");
    refused({ recovery: 0 }, "parameter", "recovery");
    refused({ speed: 0 }, "parameter", "speed");
    refused({ lift: 1 }, "parameter", "lift");
    refused({ speed: 9, lift: -0.1 }, "parameter", "lift");
    assert.ok(requireMotionValue(swing({ speed: 9, lift: 0 })).end > 0, "a level return admitted");
    refused({}, "affordance", "ball", [{ ...ball, shapes: [] }, racket]);
    refused({}, "affordance", "tool", [ball, racket], {});
    refusesTargetOver(centre, (target) => swing({ target }));
  });

  test("swings a stroke in the racket hand and cuts from relax", async () => {
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanSport.racket(
      motionActionContext<IAutoMovieMotionHumanRacket.IParams>(await fixture(), {
        kind: "tennisForehand",
      }),
    ));
    assert.ok(prepared.end > 0);
    for (const name of ["stand", "walk", "racket"])
      assert.deepEqual(
        prepared.interrupts[name]?.map((row) => row.window.start),
        ["relax"],
      );
  });

  /**
   * The sprint set's centre-of-mass stratum is the body's own sex (#5057).
   *
   * Scenarios:
   *
   * 1. A body made with the person's sex sets.
   * 2. The same rig made with no sex is refused on `sex`, since no measured
   *    stratum applies.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the stratum's source and the refusal's axis.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares the public athletics template on two bodies of one rig.
   * @evidence contracts/development/testing.md#independent-expectations The refusal's kind and axis are the documented ones; the admitted body differs only by its sex.
   */
  test("reads the set's centre-of-mass stratum from the body's sex", async () => {
    const sexed: IAutoMovieMotionHumanBody = await fixture();
    assert.equal(sexed.sex, "male");
    const play = (body: IAutoMovieMotionHumanBody) =>
      AutoMovieMotionHumanSport.athletics(
        motionActionContext<IAutoMovieMotionHumanAthletics.IParams>(body, {
          hold: 0.2,
        }),
      );
    assert.ok(requireMotionValue(play(sexed)).end > 0);
    const unsexed: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      sexed.skeleton,
      sexed.profile,
    );
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(play(unsexed));
    assert.equal(refused.kind, "participant");
    assert.equal(refused.axis, "sex");
  });

  test("refuses a sprint start's negative hold beside an admitted zero", async () => {
    const play = async (hold: number) =>
      AutoMovieMotionHumanSport.athletics(
        motionActionContext<IAutoMovieMotionHumanAthletics.IParams>(
          await fixture(),
          { hold },
        ),
      );
    assert.ok(requireMotionValue(await play(0)).end > 0);
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(await play(-0.1));
    assert.equal(refused.kind, "parameter");
    assert.equal(refused.axis, "hold");
  });

  /**
   * The manner's intensity sizes the sprint start's drive off the set and
   * leaves the set in place (#4865).
   *
   * Scenarios:
   *
   * 1. At `set` the hips and the rear foot stand where a start with no manner
   *    sets them: the set's contacts and measured offsets do not scale.
   * 2. At block exit, half the intensity carries the hips and the recovering
   *    rear foot half as far off their set places as the neutral start does.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names what the intensity sizes and what it keeps.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares the public athletics template with and without a manner on one seed and reads the displayed bones.
   * @evidence contracts/development/testing.md#independent-expectations Each half-intensity travel is compared with half the neutral start's own travel, not with the law's shares.
   */
  test("sizes the drive off the set by the manner's intensity and keeps the set", async () => {
    const performer: IAutoMovieMotionHumanBody = await fixture();
    const display = motionActionContext.prepareDisplay(performer);
    // The front foot is the left when none is named, so the right recovers.
    const bones = ["hips", "rightFoot"] as const;
    function start(
      manner?: IAutoMovieMotionManner,
    ): (at: "set" | "exit") => IAutoMovieVector3[] {
      const context = motionActionContext<IAutoMovieMotionHumanAthletics.IParams>(
        performer,
        { hold: 0.2, drive: 0.4, ...(manner === undefined ? {} : { manner }) },
      );
      const prepared: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanSport.athletics(context));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(performer, prepared);
      const set = prepared.events.find((event) => event.name === "set");
      assert.ok(set !== undefined, "set is an event");
      return (at: "set" | "exit"): IAutoMovieVector3[] => {
        const shown: IAutoMovieResolvedBones = display(
          read(
            at === "set" ? set.time : prepared.end,
            [],
            undefined,
            context.entry.posture,
          ),
        ).bones;
        return bones.map(
          (bone) => shown[AutoMovieEngineBoneIndex[bone]]!.worldPosition,
        );
      };
    }
    const full = start();
    const half = start({ intensity: 0.5 });
    bones.forEach((bone, i: number): void => {
      assert.ok(
        AutoMovieEngineVector3.distance(half("set")[i]!, full("set")[i]!) < 1e-9,
        `${bone} keeps its set place`,
      );
      const travel = (of: typeof full): IAutoMovieVector3 =>
        AutoMovieEngineVector3.subtract(of("exit")[i]!, of("set")[i]!);
      const halved: number = AutoMovieEngineVector3.distance(
        travel(half),
        AutoMovieEngineVector3.scale(travel(full), 0.5),
      );
      assert.ok(
        AutoMovieEngineVector3.length(travel(full)) > 0.1 &&
          halved <= AutoMovieEngineFilmTolerance.SITE,
        `${bone} travels ${AutoMovieEngineVector3.length(travel(half))} m at half intensity, ${AutoMovieEngineVector3.length(travel(full))} m at full; off by ${halved} m`,
      );
    });
  });
});

/**
 * A relay pass, one role of it, is planned on the arm's clock over the run
 * (#4932).
 *
 * Scenarios:
 *
 * 1. The outgoing role leaves the swing one free-movement time of its measured
 *    travel before the pass, meets the authored palm at the pass second less
 *    the action's start, holds the hand-over hold and returns over the same
 *    travel; `pass` is decisive.
 * 2. The incoming role meets its partner's palm at the same second as a touch.
 * 3. A worn baton, an outgoing role with no palm and a pass before the arm can
 *    reach it are refused on their axes, the early pass with its earliest
 *    second, beside the admitted mimed pass.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names each role's timing, the decisive pass and each documented refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the public relay template on fixture contexts and reads the plan's events, end and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The pass second is the authored film second less the context's offset; the reach and return times are read from the public reach measure and free-movement time, and the hold from the public defaults.
 */
describe("relay pass", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const PALM: IAutoMovieVector3 = { x: -0.2, y: 0.1, z: -0.3 };
  const OFFSET = 2;
  const TIME = 3.5;
  const nclose = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

  /** The partner, standing just ahead and to the left. */
  const partner: IAutoMovieMotionHumanPosture = new AutoMovieMotionHumanPerformance({
    seed: "unit",
    performers: [
      {
        subject: "b",
        body,
        at: { x: 0.35, y: 0, z: 0.45 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
    ],
    composition: { type: "sequence", parts: [] },
  }).posture("b")(0);

  function context(
    params: Partial<IAutoMovieMotionHumanRelayPass.IParams>,
    palm: IAutoMovieVector3 | null = PALM,
  ): IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRelayPass.IParams> {
    return motionActionContext<IAutoMovieMotionHumanRelayPass.IParams>(
      body,
      {
        role: "outgoing",
        partner: "b",
        time: TIME,
        ...(palm === null ? {} : { palm }),
        ...params,
      },
      {
        offset: OFFSET,
        partners: [
          {
            subject: "b",
            body,
            plan: { end: 4, events: [], contacts: [], posture: () => partner },
          },
        ],
      },
    );
  }

  function at(motion: IAutoMovieMotionHumanPrepared, name: string): number {
    const event = motion.events.find((e): boolean => e.name === name);
    assert.ok(event !== undefined, `${name} is an event`);
    return event.time;
  }

  test("returns the missing palm site at the authored relay second", (): void => {
    const runner: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRelayPass.IParams> =
      motionActionContext<IAutoMovieMotionHumanRelayPass.IParams>(
        body,
        { role: "incoming", partner: "marker", time: TIME },
        {
          offset: OFFSET,
          props: [{
            subject: "marker",
            points: {},
            frame: {
              position: { x: 0, y: 1, z: 0.3 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
            },
          }],
        },
      );
    const declined: ReturnType<typeof AutoMovieMotionHumanSport.relayPass> =
      AutoMovieMotionHumanSport.relayPass(runner);
    const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(declined);
    assert.equal(declined.value, null);
    assert.deepEqual([missing.kind, missing.axis, missing.value], ["affordance", "target.site", "palmRight"]);
    assert.ok(missing.location?.filmTime !== undefined && nclose(missing.location.filmTime, TIME));
  });

  test("plans each role's reach, pass, hold and return around the shared second", () => {
    const pass: number = TIME - OFFSET;
    const hold: number = AutoMovieMotionHumanDefaults.number(context({}), {
      key: "handover.hold",
    }).value;
    const roles: [
      IAutoMovieMotionHumanRelayPass.IParams["role"],
      IAutoMovieMotionFrameTarget,
      IAutoMovieMotionHumanEffector,
    ][] = [
      [
        "outgoing",
        {
          // The palm from the pelvis's rest place over the rig origin.
          type: "offset",
          of: { type: "root" },
          transform: {
            position: AutoMovieEngineVector3.add(
              body.rest[AutoMovieEngineBoneIndex.hips]!,
              PALM,
            ),
            rotation: { x: 0, y: Math.SQRT1_2, z: -Math.SQRT1_2, w: 0 },
          },
        },
        { type: "hand", side: "right", surface: "palm" },
      ],
      [
        "incoming",
        { type: "site", entity: "b", site: "palmRight" },
        { type: "hand", side: "right", surface: "fist" },
      ],
    ];
    for (const [role, target, effector] of roles) {
      const occurrence = context({ role });
      const travel: number = requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(
        occurrence,
        { limb: "rightArm", side: "right", target, effector },
      )(pass)).travel;
      const reach: number = requireMotionValue(AutoMovieMotionHumanVariation.transport(
        occurrence,
        { distance: travel, target: 0 },
      )).duration;
      const motion: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanSport.relayPass(occurrence));
      assert.ok(nclose(at(motion, "reach"), pass - reach), `${role} leaves the swing ${reach} s before the pass`);
      assert.ok(nclose(at(motion, "pass"), pass), `${role} meets the goal at ${pass} s`);
      assert.ok(nclose(at(motion, "back"), pass + hold), `${role} holds ${hold} s`);
      assert.ok(motion.end > pass + hold, `${role} returns after the hold`);
      assert.equal(motion.decisive, "pass", role);
    }
  });

  test("meets an explicitly opposite passing hand at the same film second", () => {
    const occurrence = context({ role: "incoming", hand: "left", partnerHand: "right" });
    const travel: number = requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(occurrence, {
      limb: "leftArm",
      side: "left",
      target: { type: "site", entity: "b", site: "palmRight" },
      effector: { type: "hand", side: "left", surface: "fist" },
    })(TIME - OFFSET)).travel;
    const duration: number = requireMotionValue(AutoMovieMotionHumanVariation.transport(occurrence, {
      distance: travel, target: 0,
    })).duration;
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanSport.relayPass(occurrence));
    assert.ok(nclose(at(motion, "pass"), TIME - OFFSET));
    assert.ok(nclose(at(motion, "reach"), TIME - OFFSET - duration));
  });

  test("refuses a worn baton, a missing palm and a pass the arm cannot reach in time", () => {
    function refused(
      params: Partial<IAutoMovieMotionHumanRelayPass.IParams>,
      axis: string,
      palm: IAutoMovieVector3 | null = PALM,
    ): ReturnType<typeof readMotionFinding> {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanSport.relayPass(context(params, palm)),
      );
      assert.deepEqual([finding.kind, finding.axis], ["parameter", axis], finding.reason);
      return finding;
    }
    refused({ baton: "baton", end: "front" }, "baton");
    refused({}, "palm", null);
    const early: ReturnType<typeof readMotionFinding> = refused({ time: OFFSET + 0.01 }, "time");
    assert.ok(
      early.feasible?.kind === "range" &&
        early.feasible.minimum !== null &&
        early.feasible.minimum > OFFSET + 0.01,
      "the early pass names the earliest second the arm can reach",
    );
    const earliest: number =
      early.feasible?.kind === "range" ? early.feasible.minimum! : Number.NaN;
    assert.ok(AutoMovieMotionHumanSport.relayPass(context({ time: earliest + 1e-6 })).success);
    assert.ok(AutoMovieMotionHumanSport.relayPass(context({ role: "incoming" }, null)).success);
  });

  test("a relay over a sprint replaces only its passing arm at the authored second", () => {
    const design = {
      seed: "relay-on-sprint",
      performers: [{
        subject: "runner",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" } as const,
      }],
    };
    const sprint = () => AutoMovieMotionHumanChain.subject("runner").play({
      name: "sprint",
      template: AutoMovieMotionHumanGait.sprint,
      params: { to: { x: 0, y: 0, z: 12 } },
    });
    const time = 1.5;
    const unoverlaid = new AutoMovieMotionHumanPerformance({ ...design, composition: sprint().node });
    const passing = new AutoMovieMotionHumanPerformance({
      ...design,
      composition: sprint().over((over) => over.play({
        name: "relayOutgoing",
        template: AutoMovieMotionHumanSport.relayPass,
        params: { role: "outgoing", partner: "receiver", time, palm: PALM },
      })).node,
    });
    assert.ok(time < passing.end);
    assert.equal(passing.end, unoverlaid.end);
    const before = unoverlaid.bones("runner")(time);
    const after = passing.bones("runner")(time);
    for (const bone of ["hips", "spine", "leftHand", "leftFoot", "rightFoot"] as const)
      assert.deepEqual(after[AutoMovieEngineBoneIndex[bone]], before[AutoMovieEngineBoneIndex[bone]], bone);
    assert.notDeepEqual(after[AutoMovieEngineBoneIndex.rightHand], before[AutoMovieEngineBoneIndex.rightHand]);
  });
});

/**
 * A baseball fielding position is a squat phrase on the crouch's clock
 * (#4935).
 *
 * Scenarios:
 *
 * 1. Each position sets over its squat's descent, holds `hold` seconds from
 *    `ready` and rises over the same time; `ready` is decisive. The catcher's
 *    deep squat descends longer than the grounder's parallel one by the square
 *    root of its greater knee travel, sqrt(150 / 100).
 * 2. The batting stance, a catcher's crouch with no glove and a negative hold
 *    are refused on their axes, beside the admitted zero hold and the grounder,
 *    which takes no glove.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names each position's phrase, the decisive instant and each documented refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the public baseball template on fixture contexts and reads the plan's events, end and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The hold is the authored seconds, the rise equals the descent, and the descents' ratio is the cited square root of the knee travels.
 */
describe("baseball", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const GLOVE: IAutoMovieVector3 = { x: 0.1, y: -0.3, z: 0.55 };
  const nclose = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

  function prepare(
    params: IAutoMovieMotionHumanBaseball.IParams,
  ): IAutoMovieMotionHumanPrepared {
    return requireMotionValue(AutoMovieMotionHumanSport.baseball(
      motionActionContext<IAutoMovieMotionHumanBaseball.IParams>(body, params),
    ));
  }

  function at(motion: IAutoMovieMotionHumanPrepared, name: string): number {
    const event = motion.events.find((e): boolean => e.name === name);
    assert.ok(event !== undefined, `${name} is an event`);
    return event.time;
  }

  test("sets, holds and rises over each position's squat", () => {
    const descents: number[] = [];
    for (const params of [
      { kind: "catcherCrouch", glove: GLOVE, hold: 2 },
      { kind: "groundBall", hold: 2 },
    ] as const satisfies readonly IAutoMovieMotionHumanBaseball.IParams[]) {
      const motion: IAutoMovieMotionHumanPrepared = prepare(params);
      const set: number = at(motion, "set");
      const ready: number = at(motion, "ready");
      const relax: number = at(motion, "relax");
      assert.ok(nclose(set, 0), `${params.kind} sets at the start`);
      assert.ok(nclose(relax - ready, 2), `${params.kind} holds 2 s`);
      assert.ok(nclose(motion.end - relax, ready - set), `${params.kind} rises as long as it set`);
      assert.equal(motion.decisive, "ready", params.kind);
      descents.push(ready - set);
    }
    assert.ok(
      Math.abs(descents[0]! / descents[1]! - Math.sqrt(150 / 100)) < 1e-4,
      `the deep squat's descent is sqrt(1.5) of the parallel one's: ${descents[0]} / ${descents[1]}`,
    );
  });

  test("refuses the batting stance, a glove-less catcher and a negative hold", () => {
    const address: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanSport.baseball(motionActionContext(body, { kind: "battingStance", hold: 1 })));
    assert.deepEqual([address.kind, address.axis], ["parameter", "address"]);
    for (const [params, axis] of [
      [{ kind: "catcherCrouch", hold: 1 }, "glove"],
      [{ kind: "groundBall", hold: -0.1 }, "hold"],
    ] as const satisfies readonly (readonly [IAutoMovieMotionHumanBaseball.IParams, string])[]) {
      const result = AutoMovieMotionHumanSport.baseball(motionActionContext(body, params));
      assert.equal(result.value, null);
      const finding = readMotionFinding(result);
      assert.deepEqual([finding.kind, finding.path], ["parameter", axis], axis);
    }
    assert.doesNotThrow(() => prepare({ kind: "groundBall", hold: 0 }));
    assert.doesNotThrow(() => prepare({ kind: "catcherCrouch", glove: GLOVE, hold: 1 }));
  });
});

/**
 * Each runner's sprint start is their own, varied by the take and spread by
 * skill (#4875).
 *
 * Scenarios:
 *
 * 1. The same seed and skill replay the same crouch and reaction.
 * 2. Another take seed draws another crouch and another reaction to the gun:
 *    the hands leave the track at another delay after `gun`.
 * 3. Over the same six seeds a novice's crouch varies more, relative to its
 *    mean, than an elite's. The reaction to the gun is the generic heard band,
 *    the same at every skill (Kida, Oda and Matsumura 2005).
 * 4. At a novice's, a trained and an elite skill each drawn crouch lies within
 *    the declared crouch at that skill and its scatter there.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the drawn crouch and reaction, the replay, the seed and skill dependence and the declared band.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the public athletics template on seeded contexts and reads the plan's events and reported variations.
 * @evidence contracts/development/testing.md#independent-expectations Replay and seed dependence compare plans with each other; the skill comparison reads each sample's own coefficient of variation; the band is computed from the declared figures written here, not from the plan.
 */
describe("athletics variation", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const params: IAutoMovieMotionHumanAthletics.IParams = { hold: 0.5, drive: 0.4 };

  function start(seed: string, p: number): IAutoMovieMotionHumanPrepared {
    return requireMotionValue(AutoMovieMotionHumanSport.athletics({
      ...motionActionContext(body, params, { seed }),
      skill: motionActionContext.skill(p, seed),
    }));
  }

  function at(motion: IAutoMovieMotionHumanPrepared, name: string): number {
    const event = motion.events.find((e): boolean => e.name === name);
    assert.ok(event !== undefined, `${name} is an event`);
    return event.time;
  }

  /** The drawn crouch, seconds, and the hands' delay after the gun. */
  function drawn(motion: IAutoMovieMotionHumanPrepared): [number, number] {
    return [at(motion, "set"), at(motion, "release") - at(motion, "gun")];
  }

  test("replays the same start for the same seed and skill", () => {
    assert.deepStrictEqual(drawn(start("take", 2 / 3)), drawn(start("take", 2 / 3)));
  });

  test("draws another crouch and reaction under another take seed", () => {
    const a: [number, number] = drawn(start("take-a", 2 / 3));
    const b: [number, number] = drawn(start("take-b", 2 / 3));
    assert.ok(a[0] !== b[0] && a[1] !== b[1], `${a} vs ${b}`);
    assert.ok(a[1] > 0 && b[1] > 0, "the hands leave after the gun");
  });

  test("scatters a novice's crouch more than an elite's", () => {
    const spread = (p: number): number => {
      const values: number[] = Array.from({ length: 6 }, (_, i: number): number => drawn(start(`spread-${i}`, p))[0]);
      const mean: number = values.reduce((sum: number, v: number): number => sum + v, 0) / values.length;
      const variance: number = values.reduce((sum: number, v: number): number => sum + (v - mean) ** 2, 0) / values.length;
      return Math.sqrt(variance) / mean;
    };
    const novice: number = spread(0);
    const elite: number = spread(1);
    assert.ok(novice > elite, `novice ${novice} elite ${elite}`);
  });

  test("draws each crouch within the declared crouch's scatter at the skill", () => {
    // The provisional crouch from behind the blocks to the settled set:
    // 1.8 s at novice to 1.3 s at elite, scattered 12 % at novice and 5 % at
    // elite.
    for (const p of [0, 2 / 3, 1]) {
      const [shortest, longest] = variationBand(p, 1.8, 1.3, [0.12, 0.05]);
      for (let i: number = 0; i < 6; ++i) {
        const use = start(`band-${i}`, p).variations?.find((u) => u.key === "athletics.crouch");
        assert.ok(use !== undefined, "the crouch is drawn and reported");
        assert.ok(shortest <= use.value && use.value <= longest, `skill ${p}: the drawn ${use.value} s crouch lies within [${shortest}, ${longest}] s`);
      }
    }
  });
});
