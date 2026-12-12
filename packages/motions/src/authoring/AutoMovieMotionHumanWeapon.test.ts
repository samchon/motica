import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefenceOutcome,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedWeapon,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionHumanWeapon,
  IAutoMovieRandom,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanWeapon,
} from "../index";
import { captureRefusal } from "../internal/test/motions/captureRefusal";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { isHumanMotionAbort, type HumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";

/**
 * A weapon offer prepares a limb's striking capsules and active window, and a
 * feint retimes the delivery.
 *
 * Scenarios:
 *
 * 1. A right-arm offer starts at action second zero and ends at the impact
 *    instant plus the settling tail, even when the action starts later in the
 *    film. The three capsules use the arm's girths and segment lengths.
 * 2. A left-leg offer gives thigh, shin and foot capsules at the leg's girths.
 * 3. Every right-arm capsule names the same ride. Repeating the offer gives
 *    the same bone attachments and endpoints.
 * 4. A closing instant before the opening is refused on end, with times
 *    strictly after the opening as feasible.
 * 5. Showing 0.4 of a 0.5-second delivery places shown at 0.2 seconds and ends
 *    at 0.4 seconds. Shares of zero and one are refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the limb shapes, timing, ride and refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the weapon owner's offer and feint and reads their prepared outputs.
 * @evidence contracts/development/testing.md#independent-expectations The radii and segment lengths come from the body measures. The window and feint seconds follow from the fixed phase lengths and the authored share.
 */
describe("weapon", () => {
  /** The launch phase and the delivery to the planned contact, seconds. */
  const LAUNCH: number = 0.3;

  const DELIVERY: number = 0.4;

  /**
   * The settling tail a weapon stays live past its contact, seconds: the
   * defaults entry `weapon.tail`.
   */
  const TAIL: number = 0.1;

  test("A weapon offer prepares a limb's striking capsules and active window, and a feint retimes the delivery", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {}, { offset: 2 });
    const m = body.measure;
    const phases: IAutoMovieMotionHumanPhases<string> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "launch", length: LAUNCH, fixed: true },
          { name: "impact", length: DELIVERY, fixed: true },
        ],
      }));
    function offer(limb: AutoMovieHumanLimb): IAutoMovieMotionHumanPreparedPart {
      return AutoMovieMotionHumanWeapon.offer(context, {
        phases,
        weapon: { type: "limb", limb },
        start: "launch",
        end: "impact",
      });
    }

    // 1. The arm's capsules and their window.
    const offered: IAutoMovieMotionHumanPreparedPart = offer("rightArm");
    assert.ok(offered.defaults.length === 1 &&
        offered.defaults[0]!.key === "weapon.tail" &&
        offered.defaults[0]!.value === TAIL, "the part reports the settling tail it read");
    const weapons: readonly IAutoMovieMotionHumanPreparedWeapon[] = offered.weapons;
    assert.deepEqual(weapons.map((w: IAutoMovieMotionHumanPreparedWeapon): string => w.id), ["rightArm.upperArm", "rightArm.forearm", "rightArm.fist"], "an arm's capsule ids");
    assert.ok(weapons.every(
        (w: IAutoMovieMotionHumanPreparedWeapon): boolean =>
          w.start === 0 && nclose(w.end, LAUNCH + TAIL, 1e-12),
      ), "the weapon is live from the launch until the contact plus the tail");

    // 2. The arm's girths.
    assert.ok(weapons[0]!.radius === m.upperArmRadius &&
        weapons[0]!.tailRadius === m.forearmRadius &&
        weapons[1]!.radius === m.forearmRadius &&
        weapons[1]!.tailRadius === undefined &&
        weapons[2]!.radius === m.forearmRadius, "the upper arm tapers to the forearm's girth, which the fist keeps");

    // 3. The axes are the arm's segments.
    assert.ok(weapons[0]!.bone === "rightUpperArm" &&
        weapons[1]!.bone === "rightLowerArm" &&
        weapons[2]!.bone === "rightHand" &&
        nclose(
          AutoMovieEngineVector3.distance(weapons[0]!.tip, weapons[0]!.tail),
          m.upperArm,
          1e-3,
        ) &&
        nclose(
          AutoMovieEngineVector3.distance(weapons[1]!.tip, weapons[1]!.tail),
          m.forearm,
          1e-3,
        ), "the capsules follow the arm's bones and segment lengths");

    // 4. A leg.
    const leg: readonly IAutoMovieMotionHumanPreparedWeapon[] =
      offer("leftLeg").weapons;
    assert.deepEqual(leg.map((w) => w.id), ["leftLeg.thigh", "leftLeg.shin", "leftLeg.foot"], "a leg's capsule ids");
    assert.ok(leg[0]!.radius === m.thighRadius && leg[0]!.tailRadius === m.shankRadius, "a leg's capsules at the leg's girths");

    // 5. The ride.
    assert.deepEqual(offered.modifiers, [
      "weapon.rightArm",
    ], "the part's ride");
    for (const weapon of weapons)
      assert.deepEqual(weapon.rides, ["weapon.rightArm"], "the capsule's ride");

    // 6. A window out of order.
    const late: HumanMotionAbort | null = captureRefusal(
      isHumanMotionAbort,
      () =>
        AutoMovieMotionHumanWeapon.offer(context, {
          phases,
          weapon: { type: "limb", limb: "rightArm" },
          start: "impact",
          end: "launch",
        }),
    );
    assert.ok(late !== null &&
        late.kind === "parameter" &&
        late.axis === "end" &&
        JSON.stringify(late.feasible) ===
          JSON.stringify({
            kind: "range",
            minimum: LAUNCH,
            maximum: null,
            unit: "s",
            open: "minimum",
          }) &&
        late.fix.length > 0 &&
        !late.fix.includes(". "), "a window closing before it opens is refused on end");

    // 7. A feint.
    const feint: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanWeapon.feint(context, {
      delivery: 0.5,
      share: 0.4,
    }));
    assert.ok(feint.time("delivery") === 0 &&
        nclose(feint.time("shown"), 0.2, 1e-12) &&
        nclose(feint.time("end"), 0.4, 1e-12) &&
        nclose(feint.end, 0.4, 1e-12), "a feint shows its share and returns in the same time");
    for (const share of [0, 1]) {
      const result: ReturnType<typeof AutoMovieMotionHumanWeapon.feint> = AutoMovieMotionHumanWeapon.feint(context, { delivery: 0.5, share });
      assert.equal(result.value, null);
      const found: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
      assert.ok(found !== null &&
          found.kind === "parameter" &&
          found.axis === "share" &&
          JSON.stringify(found.feasible) ===
            JSON.stringify({
              kind: "range",
              minimum: 0,
              maximum: 1,
              unit: "",
              open: "both",
            }), `a feint showing a share of ${share} is refused on share`);
    }

    const repeated: readonly IAutoMovieMotionHumanPreparedWeapon[] =
      offer("rightArm").weapons;
    assert.deepEqual(repeated.length, weapons.length, "same number of capsules");
    for (const [i, weapon] of repeated.entries()) {
      const first: IAutoMovieMotionHumanPreparedWeapon = weapons[i]!;
      assert.ok(weapon.bone === first.bone &&
          vclose(weapon.tip, first.tip, 1e-12) &&
          vclose(weapon.tail, first.tail, 1e-12), "the same offer gives the same attached capsule");
    }
  });
});

/**
 * The weapon owner decides a defence from the two performers' timing: in time
 * with a margin to spare, late within half the defence's movement, failed
 * beyond; unforced it is whatever the defender's draws give; forced, the start
 * is drawn strictly inside both the outcome's band and the defender's
 * plausible band, stretching the attack toward it, and an outcome no allowed
 * stretch makes plausible is refused.
 *
 * Scenarios:
 *
 * 1. Positive, slightly negative and substantially negative margins are in
 *    time, late and failed, respectively. At zero the outcome is in time, and
 *    at minus half the movement it fails.
 * 2. A novice's reaction law is 0.335, 0.06 and 0.04 s, banded at `mu - 2.326
 *    sigma` and `mu + 2.326 sigma + tau ln 100`; its anticipation lead is 0 to
 *    0.03 s. A reaction drawn far beyond either edge is held at that edge.
 * 3. Unforced, `defend`'s margin is the hit less the start and the movement,
 *    classified, at no stretch; the same context decides the same twice.
 * 4. Forced to each outcome, the decision is that outcome, its reaction and lead
 *    inside the defender's bands.
 * 5. Forced in time against an attack that lands at once and may not stretch,
 *    it is refused on `outcome` with the outcomes it can reach; a contact not
 *    after the launch is refused on `attack.hit`, a movement of 0 on
 *    `movement`, a telegraph of 2 on `attack.telegraph`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the margins, the bands, the reaction law's values and each refusal's axis.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the owner's defend with fixed streams for the boundary and reaction witnesses and a seeded performer for unforced replay.
 * @evidence contracts/development/testing.md#independent-expectations The band edges are 0 and minus half the movement; the reaction band is the ex-Gaussian's normal quantiles and the exponential's 99 % point, computed here by hand.
 */
describe("weapon defend", () => {
  /** A random stream reading its floats from a table, by index. */
  function table(floats: readonly number[]): IAutoMovieRandom {
    const random: IAutoMovieRandom = {
      seed: "table",
      block: (): [number, number, number, number] => [0, 0, 0, 0],
      uint32: (): number => 0,
      float: (index: number): number => floats[index] ?? 0.5,
      stream: (): IAutoMovieRandom => random,
    };
    return random;
  }

  /** A 0.4 s attack telegraphed half way, met by a 0.2 s defence. */
  const DEFEND: IAutoMovieMotionHumanWeapon.IDefend = {
    attack: { launch: 0, hit: 0.4, telegraph: 0.5, stretch: [0.5, 2] },
    movement: 0.2,
  };

  /*
   * The refusal a call throws, or null when it returns.
   */
  function refusal(run: () => unknown): HumanMotionAbort | null {
    try {
      run();
    } catch (error: unknown) {
      if (isHumanMotionAbort(error)) return error;
      throw error;
    }
    return null;
  }

  test("The weapon owner decides a defence from the two performers' timing: in time with a margin to spare, late within half the defence's movement, failed beyond; unforced it is whatever the defender's draws give; forced, the start is drawn strictly inside both the outcome's band and the defender's plausible band, stretching the attack toward it, and an outcome no allowed stretch makes plausible is refused", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const novice: IAutoMovieMotionHumanActionContext = {
      ...context,
      skill: motionActionContext.skill(0, "weapon-defend"),
      random: () => table([0.5, 0.25, 0, 0]),
    };
    // Cancel the fixed 0.335 s reaction against launch. The binary fractions
    // make both boundary margins exact and expose changes in inclusivity.
    const margins: readonly [number, number, IAutoMovieMotionHumanDefenceOutcome.Outcome][] = [
      [0.375, 0.125, "inTime"],
      [0.25, 0, "inTime"],
      [0.1875, -0.0625, "late"],
      [0.125, -0.125, "fail"],
      [0.0625, -0.1875, "fail"],
    ];
    for (const [hit, margin, outcome] of margins) {
      const decision = AutoMovieMotionHumanWeapon.defend(novice, {
        attack: { launch: -0.335, hit, telegraph: 0.5 },
        movement: 0.25,
      });
      assert.ok(nclose(decision.margin, margin, 1e-12) && decision.outcome === outcome, `the ${margin} s margin is ${outcome}`);
    }

    // Box-Muller produces zero at a quarter turn and +1 for exp(-1/2) at zero
    // turn. An exponential draw at 1 - exp(-1) gives exactly one time constant.
    const low: number = 0.335 - 2.326 * 0.06;
    const high: number = 0.335 + 2.326 * 0.06 + 0.04 * Math.log(100);
    const draws: readonly [readonly number[], number, number][] = [
      [[0.5, 0.25, 0, 0], 0.335, 0],
      [[Math.exp(-0.5), 0, 0, 0.5], 0.395, 0.015],
      [[0.5, 0.25, 1 - Math.exp(-1), 0], 0.375, 0],
      [[0.5, 0.25, 1 - 1e-12, 1 - 1e-12], high, 0.03],
      [[1e-12, 0.5, 0, 0], low, 0],
    ];
    for (const [floats, reaction, lead] of draws) {
      const decision = AutoMovieMotionHumanWeapon.defend(
        { ...novice, random: () => table(floats) },
        DEFEND,
      );
      assert.ok(nclose(decision.reaction, reaction, 1e-12) &&
          nclose(decision.lead, lead, 1e-12) &&
          nclose(decision.start, reaction - 0.5 * lead, 1e-12), `the novice draws ${reaction} s reaction and ${lead} s lead`);
    }
    // 3. Unforced, on a performer's context.
    const free: IAutoMovieMotionHumanDefenceOutcome.IDecision =
      AutoMovieMotionHumanWeapon.defend(context, DEFEND);
    assert.ok(nclose(free.margin, 0.4 - (free.start + 0.2), 1e-12) &&
        free.outcome === (free.margin >= 0 ? "inTime" : free.margin > -0.1 ? "late" : "fail") &&
        free.stretch === 1 &&
        JSON.stringify(AutoMovieMotionHumanWeapon.defend(context, DEFEND)) ===
          JSON.stringify(free), "unforced");

    // 4. Forced.
    for (const outcome of ["inTime", "late", "fail"] as const) {
      const forced: IAutoMovieMotionHumanDefenceOutcome.IDecision =
        AutoMovieMotionHumanWeapon.defend(novice, { ...DEFEND, forced: outcome });
      assert.ok(forced.outcome === outcome &&
          forced.reaction >= low - 1e-12 &&
          forced.reaction <= high + 1e-12 &&
          forced.lead >= -1e-12 &&
          forced.lead <= 0.03 + 1e-12, `forced ${outcome}`);
    }

    // 5. Refusals.
    const implausible: HumanMotionAbort | null = refusal(() =>
      AutoMovieMotionHumanWeapon.defend(context, {
        attack: { launch: 0, hit: 0.01, telegraph: 0.5, stretch: [1, 1] },
        movement: 0.2,
        forced: "inTime",
      }),
    );
    assert.ok(implausible !== null &&
        implausible.kind === "parameter" &&
        implausible.axis === "outcome" &&
        implausible.feasible?.kind === "alternatives", "an implausible forced outcome is refused with the reachable ones");
    const cases: readonly [string, IAutoMovieMotionHumanWeapon.IDefend][] = [
      ["attack.hit", { ...DEFEND, attack: { ...DEFEND.attack, hit: 0 } }],
      ["movement", { ...DEFEND, movement: 0 }],
      [
        "attack.telegraph",
        { ...DEFEND, attack: { ...DEFEND.attack, telegraph: 2 } },
      ],
    ];
    for (const [axis, props] of cases) {
      const found: HumanMotionAbort | null = refusal(() =>
        AutoMovieMotionHumanWeapon.defend(context, props),
      );
      assert.ok(found !== null && found.kind === "parameter" && found.axis === axis, `a defence is refused on ${axis}`);
    }
  });
});

/**
 * The weapon owner's strike drives a limb's surface onto a target through
 * `AutoMovieMotionHumanReach.strike`, names its decisive event by outcome,
 * offers the limb only for a `stop`, and refuses props it cannot strike with.
 *
 * The performer stands at the origin facing +Z; the target is a world frame
 * ahead, below and to the right of its right upper arm's root. The hand
 * cases use the fist surface on a neutral entry posture. The target's +Y faces
 * the performer. The phases are `windup` (0.1 s), `delivery` (0.25 s) and
 * `impact` (0.5 s): the strike launches at `delivery` and lands at `impact`.
 *
 * Scenarios:
 *
 * 1. A `land` strike of the right arm writes the right arm, names `contact` at
 *    the contact second, offers no weapon, reports the arm's
 *    impact share default `strike.impactSpeed.arm` (0.78) and the peak range's
 *    key.
 * 2. A `stop` strike also offers the right arm, with the strike record whose
 *    end joint is the right hand and whose stop is undefined until a contact is
 *    committed.
 * 3. A `miss` names `passed` instead of `contact` and offers no weapon, and a
 *    `feint` names `shown` and offers its limb with no strike record. A head
 *    butt lists its forehead goal for the
 *    trunk's lean, full at the contact, and names `contact`. An elbow strike
 *    at a point one upper-arm length ahead of the shoulder writes the arm and names
 *    `contact`.
 * 4. Refusals: instants out of order (`start`), a left-hand surface on the right
 *    arm and a held weapon with a `stop` (`effector`), a direction out of the
 *    surface (`through`), a head strike that would stop (`outcome`), a feint
 *    share of 1 (`outcome.share`), a miss clearance of 0 (`outcome.clearance`)
 *    and an impact share of 1.5 (`impact`).
 * 5. The arm posture at three seconds is the same read in forward and
 *    reverse order.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the outcome's event, the weapon, the defaults, the record and each refusal's axis.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the strike with authored props per outcome and reads the part's events, weapons, defaults, variations and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The event's share is the contact instant over the duration computed from the phase lengths; the default and the end joint are the documented contract values.
 */
describe("weapon strike", () => {
  /** A lead straight punch's peak fist speed, novice to elite (Liu et al. 2022). */
  const PEAK: IAutoMovieMotionHumanVariation.IRange = {
    key: "test.punch.peak",
    novice: 6.317,
    elite: 7.162,
    unit: "m/s",
    axis: "speed",
    source: {
      type: "cited",
      citation: "Liu et al. 2022, Frontiers in Physiology 13, 1015154",
    },
  };

  test("The weapon owner's strike drives a limb's surface onto a target through `AutoMovieMotionHumanReach.strike`, names its decisive event by outcome, offers the limb only for a `stop`, and refuses props it cannot strike with", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          root: { x: 0, y: 0, z: 0 },
          yaw: 0,
          pitch: 0,
          roll: 0,
          joints: {},
          limbs: {},
        },
      },
    );
    const phases: IAutoMovieMotionHumanPhases<string> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "windup", length: 0.1, fixed: true },
          { name: "delivery", length: 0.25, fixed: true },
          { name: "impact", length: 0.5, fixed: true },
        ],
      }));
    const shoulder: IAutoMovieVector3 = body.poseResolution
      .prepareBones(["rightUpperArm"])
      .map(context.entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const target: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: {
        position: {
          x: shoulder.x - 0.12,
          y: shoulder.y - 0.16,
          z: shoulder.z + 0.37,
        },
        // +Y turned to -Z: a quarter turn about -X.
        rotation: { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
      },
    };
    function strikePart(
      outcome: IAutoMovieMotionHumanWeapon.IOutcome,
      more: Partial<IAutoMovieMotionHumanWeapon.IStrike<string>> = {},
    ): ReturnType<typeof AutoMovieMotionHumanWeapon.strike<string>> {
      return AutoMovieMotionHumanWeapon.strike(context, {
          phases,
          limb: "rightArm",
          effector: { type: "hand", side: "right", surface: "fist" },
          target,
          outcome,
          peak: PEAK,
          start: "delivery",
          time: "impact",
          end: "end",
          ...more,
      });
    }
    function strike(
      outcome: IAutoMovieMotionHumanWeapon.IOutcome,
      more: Partial<IAutoMovieMotionHumanWeapon.IStrike<string>> = {},
    ): IAutoMovieMotionHumanPrepared {
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(strikePart(outcome, more));
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [part],
      }));
    }
    const contactSecond: number = 0.1 + 0.25;
    function eventAtContact(
      plan: IAutoMovieMotionHumanPrepared,
      name: string,
    ): boolean {
      return plan.events.some(
        (event: IAutoMovieMotionEvent): boolean =>
          event.name === name && nclose(event.time, contactSecond),
      );
    }

    // 1. A landed strike.
    const land = strike({ type: "land" });
    assert.ok(land.tracks.some((p) => p.type === "limb" && p.limb === "rightArm") &&
        eventAtContact(land, "contact") &&
        (land.weapons ?? []).length === 0 &&
        land.defaults.some(
          (d): boolean => d.key === "strike.impactSpeed.arm" && d.value === 0.78,
        ) &&
        (land.variations ?? []).some((v): boolean => v.key === PEAK.key), "a landed strike writes the arm and names its contact");

    // 2. A stopped strike offers the arm with its record.
    const stop = strike({ type: "stop" });
    const record = stop.weapons.find((weapon) => weapon.record !== undefined)?.record?.();
    assert.ok(stop.weapons.length > 0 &&
        stop.weapons.every((weapon) => weapon.rides?.join() === "weapon.rightArm") &&
        eventAtContact(stop, "contact") &&
        record?.limb === "rightHand" &&
        record.stop(phases.end) === undefined, "a stopped strike offers the arm with its record");

    // 3. A miss and a feint.
    const miss = strike({
      type: "miss",
      clearance: 0.15,
    });
    const feint = strike({
      type: "feint",
      share: 0.4,
    });
    assert.ok(eventAtContact(miss, "passed") &&
        !miss.events.some((event) => event.name === "contact") &&
        eventAtContact(feint, "shown") &&
        (miss.weapons ?? []).length === 0 &&
        (feint.weapons ?? []).length > 0 &&
        (feint.weapons ?? []).every((weapon) => weapon.record === undefined),
        "a miss names passed, offering nothing, and a feint names shown, offering its limb with no record");

    // A head butt: the trunk keeps the forehead on the target from the contact.
    const region = body.surfaces.regions.forehead;
    const bones = body.poseResolution.prepareBones([
      region.bone, "leftUpperLeg", "rightUpperLeg",
    ]).map(context.entry.pose);
    const head = bones[AutoMovieEngineBoneIndex[region.bone]]!;
    const forehead = AutoMovieEngineVector3.add(
      head.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(head.worldRotation, region.point),
    );
    const left = bones[AutoMovieEngineBoneIndex.leftUpperLeg]!.worldPosition;
    const right = bones[AutoMovieEngineBoneIndex.rightUpperLeg]!.worldPosition;
    const hips = AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.add(left, right),
      0.5,
    );
    const hinge = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(left, right),
    );
    const headTarget = AutoMovieEngineVector3.add(
      hips,
      AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.prepareAxisAngle(hinge)(20),
        AutoMovieEngineVector3.subtract(forehead, hips),
      ),
    );
    const butt = strike(
      { type: "land" },
      {
        effector: { type: "head" },
        target: {
          type: "world",
          transform: { ...target.transform, position: headTarget },
        },
      },
    );
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const headAt = body.poseResolution.prepareBones([region.bone]);
    const placedHead = headAt.map(display(reader(butt)(contactSecond)))[
      AutoMovieEngineBoneIndex[region.bone]
    ]!;
    const placedForehead = AutoMovieEngineVector3.add(
      placedHead.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(
        placedHead.worldRotation,
        region.point,
      ),
    );
    assert.ok(vclose(placedForehead, headTarget, 0.001001) &&
        eventAtContact(butt, "contact") &&
        (butt.weapons ?? []).length === 0, "a head strike leans the trunk onto its target and names its contact");

    // An elbow strike: the elbow driven onto a point one upper arm ahead of
    // the shoulder, the forearm folded behind it.
    const elbowTarget: IAutoMovieVector3 = {
      x: shoulder.x,
      y: shoulder.y,
      z: shoulder.z + body.measure.upperArm,
    };
    const elbow = strike(
      { type: "land" },
      {
        effector: { type: "elbow", side: "right" },
        through: { x: 1, y: -0.25, z: 0 },
        target: {
          type: "world",
          transform: {
            position: elbowTarget,
            rotation: { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
          },
        },
      },
    );
    // On the entry posture held, whose shoulder the target was placed from.
    function reader(motion: IAutoMovieMotionHumanPrepared) {
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const frames = motion.inputs.map(({ target, delay }) =>
        AutoMovieMotionHumanFrame.prepareSample(context, {
          target,
          ...(delay === undefined ? {} : { delay }),
        }),
      );
      return (t: number) =>
        read(
          t,
          frames.map((sample) => sample(t)),
          undefined,
          context.entry.posture,
        );
    }
    const pose = AutoMovieMotionHumanPosture.prepareDisplay(body)(
      reader(elbow)(phases.time("impact")),
    );
    const landed = body.poseResolution.prepareBones(["rightLowerArm"])
      .map(pose)[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition;
    const missDistance: number = AutoMovieEngineVector3.distance(
      landed,
      elbowTarget,
    );
    assert.ok(elbow.tracks.some((p) => p.type === "limb" && p.limb === "rightArm") &&
        eventAtContact(elbow, "contact") &&
        // Within the endpoint scatter's few millimetres and the solve's fit.
        missDistance < 0.03, `an elbow strike lays the elbow on its target at the contact (${missDistance} m)`);

    // 4. Refusals.
    const cases: readonly [string, () => ReturnType<typeof strikePart>][] = [
      [
        "start",
        () => strikePart({ type: "land" }, { start: "impact", time: "delivery" }),
      ],
      [
        "effector",
        () =>
          strikePart({ type: "land" }, { effector: { type: "hand", side: "left" } }),
      ],
      [
        "effector",
        () =>
          strikePart({ type: "stop" }, { effector: { type: "held", prop: "stick" } }),
      ],
      [
        "through",
        () => strikePart({ type: "land" }, { through: { x: 0, y: 1, z: 0 } }),
      ],
      ["outcome", () => strikePart({ type: "stop" }, { effector: { type: "head" } })],
      ["outcome.share", () => strikePart({ type: "feint", share: 1 })],
      ["outcome.clearance", () => strikePart({ type: "miss", clearance: 0 })],
      ["impact", () => strikePart({ type: "land" }, { impact: 1.5 })],
    ];
    for (const [axis, run] of cases) {
      const found: ReturnType<typeof readMotionFinding> = readMotionFinding(run());
      assert.ok(found !== null &&
          found.kind === "parameter" &&
          found.axis === axis &&
          found.fix.length > 0, `a strike is refused on ${axis}`);
    }

    // 5. Sample order, read forward and in reverse.
    const seconds: readonly number[] = [0.15, phases.time("impact"), 0.6];
    const hand = body.poseResolution.prepareBones(["rightHand"]);
    function wrist(
      plan: IAutoMovieMotionHumanPrepared,
      order: readonly number[],
    ): IAutoMovieVector3[] {
      const posture = reader(plan);
      return order.map(
        (t) => hand.map(display(posture(t)))[AutoMovieEngineBoneIndex.rightHand]!
          .worldPosition,
      );
    }
    const forward = wrist(land, seconds);
    const backward = wrist(land, [...seconds].reverse()).reverse();
    assert.ok(forward.every((point, index) => vclose(point, backward[index]!)), "the wrist is the same in any reading order");
  });
});

/**
 * A staged strike commits on its local clock and responds only to target
 * motion observed early enough to correct before the contact cue.
 *
 * Scenarios:
 *
 * 1. All three modes agree on a stationary prop.
 * 2. A prop moving early shifts the corrected wrist's contact demand by its
 *    70 mm displacement. The launch path stays fixed and the two plans agree
 *    before the prop begins moving.
 * 3. A prop moving within 25 ms of the contact changes only the live path.
 * 4. The correction preserves the exact cue and reads identically in reverse
 *    time order, even though the occurrence starts at film second two.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios specify each tracking mode, movement window, exact cue and playback order.
 * @evidence contracts/development/testing.md#behavioral-verification Composes the public strike and samples its public prepared evaluator.
 * @evidence contracts/development/testing.md#independent-expectations Predicts the world wrist displacement from the prop's stated translation and the cutoff where no correction can start.
 */
describe("weapon strike tracking", () => {
  test("A staged strike commits on its local clock and responds only to target motion observed early enough to correct before the contact cue", async () => {
    const body = await humanFixtureBody("m-average");
    const entry = motionActionContext(body, {});
    const start: number = 0.15;
    const contact: number = start + 0.7;
    const offset: number = 2;
    const shift: number = 0.07;
    const position: IAutoMovieVector3 = body.poseResolution
      .prepareBones(["rightUpperArm"])
      .map(entry.entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const frame: IAutoMovieRigidTransform = {
      position: {
        x: position.x - 0.12,
        y: position.y - 0.16,
        z: position.z + 0.37,
      },
      rotation: { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
    };
    function prepare(
      tracking: NonNullable<IAutoMovieMotionHumanWeapon.IStrike["tracking"]>,
      at: (t: number) => number,
    ): { wrist(t: number): IAutoMovieVector3; motion: IAutoMovieMotionHumanPrepared } {
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        {
          posture: entry.entry.posture,
          offset,
          props: [
            {
              subject: "pad",
              frame,
              points: {},
              motion: (t: number): IAutoMovieRigidTransform => ({
                ...frame,
                position: {
                  ...frame.position,
                  x: frame.position.x + at(t - offset),
                },
              }),
            },
          ],
        },
      );
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "ready" | "delivery" | "contact"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "ready", length: start, fixed: true },
          { name: "delivery", length: 0.7, fixed: true },
          { name: "contact", length: 0.5, fixed: true },
        ],
      }));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
        context,
        {
          phases,
          base: AutoMovieMotionHumanBase.entered(context, { phases }),
          parts: [
            requireMotionValue(AutoMovieMotionHumanWeapon.strike(context, {
              phases,
              limb: "rightArm",
              effector: { type: "hand", side: "right", surface: "fist" },
              target: { type: "root", entity: "pad" },
              outcome: { type: "land" },
              impact: 0.78,
              peak: {
                key: "test.punch.peak",
                novice: 1,
                elite: 1,
                unit: "m/s",
                source: {
                  type: "provisional",
                  missing: "a synthetic stage speed that isolates timing",
                },
              },
              start: "delivery",
              time: "contact",
              end: "end",
              tracking,
            })),
          ],
        },
      ));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
      const hand = body.poseResolution.prepareBones(["rightHand"]);
      const frames = motion.inputs.map(({ target, delay }) =>
        AutoMovieMotionHumanFrame.prepareSample(context, {
          target,
          ...(delay === undefined ? {} : { delay }),
        }),
      );
      return {
        motion,
        wrist: (t: number): IAutoMovieVector3 =>
          hand.map(display(read(t, frames.map((sample) => sample(t)), undefined, context.entry.posture)))[
            AutoMovieEngineBoneIndex.rightHand
          ]!.worldPosition,
      };
    }

    const stationary = (): number => 0;
    const early = (t: number): number => shift * Math.min(1, Math.max(0, (t - start - 0.12) / 0.13));
    const late = (t: number): number => shift * Math.min(1, Math.max(0, (t - contact + 0.025) / 0.025));
    const launch = prepare("launch", stationary);
    const initial: IAutoMovieVector3 = launch.wrist(contact);
    const moved: IAutoMovieVector3 = { ...initial, x: initial.x + shift };
    const precision: number = 1e-6;
    assert.ok(vclose(prepare("live", stationary).wrist(contact), initial, precision) &&
      vclose(prepare("corrected", stationary).wrist(contact), initial, precision), "stationary target agrees in every mode");

    const observed = prepare("corrected", early);
    assert.ok(vclose(observed.wrist(start + 0.1), launch.wrist(start + 0.1), precision) &&
      vclose(observed.wrist(contact), moved, precision) &&
      vclose(prepare("launch", early).wrist(contact), initial, precision), "only corrected follows early motion after launch");
    assert.ok(vclose(prepare("live", late).wrist(contact), prepare("live", () => shift).wrist(contact), precision) &&
      vclose(prepare("corrected", late).wrist(contact), initial, precision) &&
      vclose(prepare("launch", late).wrist(contact), initial, precision), "late displacement only changes the live plan");

    const seconds: readonly number[] = [
      start + 0.1,
      start + 0.42,
      contact,
      contact + 0.12,
    ];
    const forward: IAutoMovieVector3[] = seconds.map(observed.wrist);
    const backward: IAutoMovieVector3[] = [...seconds].reverse().map(observed.wrist).reverse();
    assert.ok(observed.motion.events.some((event) => event.name === "contact" && event.time === contact) &&
      forward.every((point, i) => vclose(point, backward[i]!, precision)), "the contact cue and reads replay");
  });
});
