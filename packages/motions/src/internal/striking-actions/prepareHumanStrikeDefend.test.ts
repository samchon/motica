import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  AutoMovieHumanoidRegion,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDefend,
  IAutoMovieMotionHumanKick,
  IAutoMovieMotionHumanPunch,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionTarget,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import { AutoMovieMotionHumanStrike } from "../../striking/AutoMovieMotionHumanStrike";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { STRIKING_DISCIPLINE } from "./STRIKING_DISCIPLINE";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

/**
 * A placed defence against a named strike, together with its performance.
 */
function defended(
  body: IAutoMovieMotionHumanBody,
  params: IAutoMovieMotionHumanDefend.IParams,
  strike: Parameters<typeof stageDefense>[2],
): { performance: AutoMovieMotionHumanPerformance; segment: IAutoMovieMotionHumanSegment } {
  const performance: AutoMovieMotionHumanPerformance = stageDefense(body, params, strike);
  assert.deepEqual(performance.errors, []);
  const segment = performance.segments("b").find((candidate) => candidate.name === "defend");
  assert.ok(segment, "the admitted defense plays");
  return { performance, segment };
}

/** Stage the same film for admitted and refused defenses. */
function stageDefense(
  body: IAutoMovieMotionHumanBody,
  params: IAutoMovieMotionHumanDefend.IParams,
  strike: {
    punch?: Pick<IAutoMovieMotionHumanPunch.IParams, "technique" | "hand">;
    row?: "jab";
    kick?: Pick<IAutoMovieMotionHumanKick.IParams, "technique" | "leg"> & {
      region: AutoMovieHumanoidRegion;
    };
    /** Seconds `b` guards before the defence opens; 0.8 when absent. */
    busy?: number;
  },
): AutoMovieMotionHumanPerformance {
  const face: (subject: string) => IAutoMovieMotionTarget = (subject) => ({
    kind: "person",
    subject,
    region: "face",
  });
  const guarded = AutoMovieMotionHumanChain.subject("a").play({
    name: "guard",
    template: AutoMovieMotionHumanStrike.guard,
    params: { duration: 0.8, facing: face("b") },
    anchor: "stance",
  });
  const struck: typeof guarded =
    strike.kick !== undefined
      ? guarded.play({
          name: "kick",
          template: AutoMovieMotionHumanStrike.kick,
          params: {
            technique: strike.kick.technique,
            ...(strike.kick.leg === undefined ? {} : { leg: strike.kick.leg }),
            at: { kind: "person", subject: "b", region: strike.kick.region },
          },
          anchor: "jab",
          discipline: STRIKING_DISCIPLINE,
        })
      : strike.row === undefined
        ? guarded.play({
            name: "punch",
            template: AutoMovieMotionHumanStrike.punch,
            params: { ...(strike.punch ?? { technique: "straight" }), at: face("b") },
            anchor: "jab",
            discipline: STRIKING_DISCIPLINE,
          })
        : guarded.play({
            name: strike.row,
            template: AutoMovieMotionHumanStrike[strike.row],
            params: { at: face("b") },
            anchor: "jab",
            discipline: STRIKING_DISCIPLINE,
          });
  return new AutoMovieMotionHumanPerformance({
    seed: "defend",
    performers: (["a", "b"] as const).map((subject) => ({
      subject,
      body,
      at: { x: 0, y: 0, z: subject === "a" ? 0 : 0.75 },
      yaw: subject === "a" ? 0 : 180,
      proficiency: { type: "level", level: "trained" } as const,
    })),
    composition: struck.with(
      AutoMovieMotionHumanChain.subject("b")
        .play({
          name: "guard",
          template: AutoMovieMotionHumanStrike.guard,
          params: { duration: strike.busy ?? 0.8, facing: face("a") },
        })
        .play({ name: "defend", template: AutoMovieMotionHumanStrike.defend, params }),
    ).node,
  });
}

/** The limbs whose bones a defence offers, each named once, sorted. */
function offered(segment: IAutoMovieMotionHumanSegment): string[] {
  return [
    ...new Set(
      segment.motion.weapons.map((weapon): string => {
        const match: RegExpMatchArray | null = /^(left|right)(UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot)/.exec(
          weapon.bone,
        );
        assert.ok(match !== null, `an offered bone of a limb: ${weapon.bone}`);
        return `${match[1]}${match[2]!.endsWith("Arm") || match[2] === "Hand" ? "Arm" : "Leg"}`;
      }),
    ),
  ].sort();
}

/** Whether two seconds agree within a microsecond. */
function nearly(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-6;
}

/** An event's second on the defence's clock. */
function at(segment: IAutoMovieMotionHumanSegment, name: string): number {
  const time: number | undefined = segment.motion.events.find((event) => event.name === name)?.time;
  assert.ok(time !== undefined, `no ${name} event`);
  return time;
}

describe("prepareHumanStrikeDefend", () => {
  // A reactive cover is too slow to be even late against a jab, whose
  // preparation shows the least; a rear hook shows more and leaves the time.
  test("sets a late cover after a rear hook's contact, within half its movement", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const { segment: late } = defended(
      body,
      { kind: "cover", against: "jab", outcome: "late" },
      { punch: { technique: "hook", hand: "rear" } },
    );
    const movement: number = at(late, "set") - at(late, "read");
    const margin: number = at(late, "contact") - at(late, "set");
    assert.ok(movement > 0, `movement ${movement}`);
    assert.ok(margin < 0 && margin > -movement / 2, `margin ${margin} over ${movement}`);
  });

  test("refuses an in-time cover no reaction to a jab can reach", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const refused = stageDefense(body, { kind: "cover", against: "jab", outcome: "inTime" }, {});
    assert.ok(refused.errors.some(({ axis }) => axis.endsWith("outcome")));
  });

  // A row is read as the strike it fixes: the jab row is the lead straight,
  // whose preparation shows too little for even a late cover.
  test("reads the jab row as the lead straight it fixes", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    for (const row of [undefined, "jab"] as const) {
      const refused = stageDefense(
        body,
        { kind: "cover", against: "jab", outcome: "late" },
        row === undefined ? {} : { row },
      );
      assert.ok(refused.errors.some(({ axis }) => axis.endsWith("outcome")), row ?? "punch");
    }
  });

  /**
   * Each defence kind moves the parts its geometry names into the strike's
   * line (#4881).
   *
   * Scenarios:
   *
   * 1. Against `a`'s rear hook at `b`'s face, which lands on `b`'s left (an
   *    attacker's right meets the defender's left), a late `cover` offers both
   *    arms, the face being central, and a late `parry`, `elbowBlock` and
   *    `highBlock` the left arm alone.
   * 2. Against `a`'s rear round kick at the outside of `b`'s left thigh, a
   *    late `check` offers the left leg alone. At `set` its knee stands
   *    between the guard's displayed hip joint height and the hip joint's
   *    rest height, its goal's, and the ankle hangs under it by the shank,
   *    turned from plumb only by the thigh's rise over level.
   * 3. A late `slip`, `sway` and `roll` offer no limb. From `read` to `set`
   *    the head leaves the hips toward `b`'s left for the slip and back away
   *    from `a` for the sway, each by at least the head's radius and half the
   *    fist's breadth (the clearance less its provisional margin), and drops
   *    for the roll by at least the head's radius (it aims at two).
   *
   * @evidence contracts/development/common.md#meaningful-documentation Each scenario names the strike, the side it lands on and the parts each kind moves.
   * @evidence contracts/development/testing.md#behavioral-verification Two performers play a strike and the public defence on one performance; its offered limbs and the head's displayed path are read.
   * @evidence contracts/development/testing.md#independent-expectations The limbs follow from the strike's side by the documented rule, the head's bounds and the check's knee and ankle from the body's own measures and rest joints, not from the plan's computed angles.
   */
  test("moves each kind's own parts into the strike's line", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const hook = { punch: { technique: "hook", hand: "rear" } } as const;
    for (const [kind, limbs] of [
      ["cover", ["leftArm", "rightArm"]],
      ["parry", ["leftArm"]],
      ["elbowBlock", ["leftArm"]],
      ["highBlock", ["leftArm"]],
    ] as const)
      assert.deepEqual(
        offered(defended(body, { kind, against: "jab", outcome: "late" }, hook).segment),
        limbs,
        kind,
      );
    const checked = defended(
      body,
      { kind: "check", against: "jab", outcome: "late" },
      { kick: { technique: "round", leg: "rear", region: "thighOuterLeft" } },
    );
    assert.deepEqual(offered(checked.segment), ["leftLeg"], "check");
    const m = body.measure;
    const site: number = AutoMovieEngineFilmTolerance.SITE;
    const leg = checked.performance.bones("b")(
      checked.segment.offset + at(checked.segment, "set"),
    );
    const hip = leg[AutoMovieEngineBoneIndex.leftUpperLeg]!.worldPosition;
    const knee = leg[AutoMovieEngineBoneIndex.leftLowerLeg]!.worldPosition;
    const ankle = leg[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
    // `b` stands on the floor, so the knee's goal stands at the hip joint's
    // rest height over it, at or above the guard's displayed hip joint.
    const level: number = body.rest[AutoMovieEngineBoneIndex.leftUpperLeg]!.y;
    assert.ok(
      knee.y >= hip.y - site && knee.y <= level + site,
      `check: knee ${knee.y.toFixed(3)} m between the hip joint's ${hip.y.toFixed(3)} m and its rest ${level.toFixed(3)} m`,
    );
    // The thigh rises from level by the angle its knee stands above the hip
    // joint, and the right-angle fold turns the shank from plumb by as much.
    const rise: number = Math.asin(Math.min(1, Math.max(0, (knee.y - hip.y) / m.thigh)));
    const hung: number = knee.y - ankle.y;
    assert.ok(
      hung >= m.shank * Math.cos(rise) - site,
      `check: the ankle hangs ${hung.toFixed(3)} m under the knee, a shank of ${m.shank.toFixed(3)} m at ${((rise * 180) / Math.PI).toFixed(1)} degrees`,
    );
    // `b` faces -Z from z = 0.75, so its left is -X and away from `a` is +Z.
    const clear: number = m.headRadius + m.handBreadth / 2;
    for (const [kind, axis, sign, least] of [
      ["slip", "x", -1, clear],
      ["sway", "z", 1, clear],
      ["roll", "y", -1, m.headRadius],
    ] as const) {
      const { performance, segment } = defended(
        body,
        { kind, against: "jab", outcome: "late" },
        hook,
      );
      assert.deepEqual(offered(segment), [], `${kind} offers no limb`);
      const bones = performance.bones("b");
      const lead = (t: number): number => {
        const b = bones(segment.offset + t);
        return (
          b[AutoMovieEngineBoneIndex.head]!.worldPosition[axis] -
          b[AutoMovieEngineBoneIndex.hips]!.worldPosition[axis]
        );
      };
      const moved: number = sign * (lead(at(segment, "set")) - lead(at(segment, "read")));
      assert.ok(moved >= least, `${kind}: ${moved.toFixed(3)} m, at least ${least.toFixed(3)} m`);
    }
  });

  /**
   * A defender still busy when the strike comes defends from the defence's
   * own opening, and a defence opened after the strike's contact is refused.
   *
   * Scenarios:
   *
   * 1. `b` guards until 0.01 s before `a`'s rear hook lands: the defence is
   *    admitted, and its `read` falls no earlier than its opening.
   * 2. `b` guards until 0.05 s past that contact: the defence is refused on
   *    `against` with its opening second, naming the contact as the latest
   *    opening.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the busy defender's two openings and what each yields.
   * @evidence contracts/development/testing.md#behavioral-verification Two performers play the strike and the public defence; the defence's events and refusal are read.
   * @evidence contracts/development/testing.md#independent-expectations The openings are set from the strike's displayed contact in a first take, not from the defence's decision.
   */
  test("defends from its own opening when busy, and refuses one opened after the contact", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const hook = { punch: { technique: "hook", hand: "rear" } } as const;
    const params = { kind: "parry", against: "jab" } as const;
    const { performance } = defended(body, params, hook);
    const strike: IAutoMovieMotionHumanSegment = performance
      .segments("a")
      .find((segment) => segment.name === "punch")!;
    const hit: number = strike.offset + at(strike, "impact");
    const late: IAutoMovieMotionHumanSegment = defended(body, params, {
      ...hook,
      busy: hit - 0.01,
    }).segment;
    assert.ok(nearly(late.offset, hit - 0.01), `opens at ${late.offset}`);
    assert.ok(at(late, "read") >= 0, `reads at ${at(late, "read")} on its own clock`);
    const refusal = stageDefense(body, params, { ...hook, busy: hit + 0.05 }).errors[0];
    assert.ok(
      refusal?.axis === "against" &&
        typeof refusal.value === "number" &&
        nearly(refusal.value, hit + 0.05) &&
        refusal.feasible?.kind === "range" &&
        refusal.feasible.maximum !== null &&
        nearly(refusal.feasible.maximum, hit),
      JSON.stringify(refusal),
    );
  });

  // A combination's next defence or a counter takes over once the contact
  // has passed, so a defence placed at its strike's start opens before the
  // previous one recovers.
  test("is cut from its contact by the next defence or a counter", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const { segment } = defended(
      body,
      { kind: "parry", against: "jab", outcome: "late" },
      { punch: { technique: "hook", hand: "rear" } },
    );
    for (const name of ["defend", "punch", "kick", "knee", "closeStrike", "footStrike"]) {
      const rows = segment.motion.interrupts[name];
      assert.ok(rows !== undefined && rows.length === 1, `${name} may cut the defence`);
      assert.deepEqual(rows[0]!.window, { start: "contact", end: 1 }, name);
    }
  });

  // The striker's own next defence may take over its return once the
  // strike has landed, so a counter can be defended in time. Each strike is
  // met by the defence its line takes: the hook by a parry, the round kick
  // at the thigh by a check.
  test("lets a defence cut a punch's or a kick's return from its impact", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    for (const [name, kind, strike] of [
      ["punch", "parry", { punch: { technique: "hook", hand: "rear" } }],
      ["kick", "check", { kick: { technique: "round", leg: "rear", region: "thighOuterLeft" } }],
    ] as const) {
      const params = { kind, against: "jab", outcome: "late" } as const;
      const segment: IAutoMovieMotionHumanSegment = defended(body, params, strike)
        .performance.segments("a")
        .find((candidate) => candidate.name === name)!;
      const rows = segment.motion.interrupts.defend;
      assert.ok(rows !== undefined && rows.length === 1, `a defence may cut the ${name}`);
      assert.deepEqual(rows[0]!.window, { start: "impact", end: 1 }, name);
    }
  });

  test("refuses a defence against an action that is no strike", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const refused = stageDefense(body, { kind: "cover", against: "stance" }, {});
    assert.ok(refused.errors.some(({ axis }) => axis === "against"));
  });
});
