import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionEvent,
  IAutoMovieMotionTarget,
} from "@automovie/interface";

import { AutoMovieMotionHumanStrike } from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";

/** A strike row or the command it is a row of. */
type Result = ReturnType<typeof AutoMovieMotionHumanStrike.punch>;
type Prepare = (context: IAutoMovieMotionHumanActionContext<never>) => Result;

/** A world point ahead of the performer, who stands at the origin facing +Z. */
function ahead(z: number, y: number): IAutoMovieMotionTarget {
  return { kind: "point", frame: "world", at: { x: 0, y, z } };
}

/** The face height a hand strike aims at, 0.5 m ahead. */
const FACE: IAutoMovieMotionTarget = ahead(0.5, 1.6);

/** The trunk height a kick aims at, 0.8 m ahead. */
const TRUNK: IAutoMovieMotionTarget = ahead(0.8, 1.0);

/** A floor-level point 0.4 m ahead, for a stomp or a sweep. */
const FLOOR: IAutoMovieMotionTarget = ahead(0.4, 0.05);

/**
 * A plan's projection a row must share with its base command: the family a
 * cut or a defence reads it by, the end, the decisive instant and every
 * event's name and second; a refusal's message otherwise.
 */
function outline(result: Result): unknown {
  const plan: Result["value"] = result.value;
  return {
    success: result.success,
    errors: result.success ? [] : result.errors,
    warnings: result.warnings ?? [],
    plan: plan === null ? null : {
      family: plan.family,
      end: plan.end,
      decisive: plan.decisive,
      events: plan.events.map(({ name, time }: IAutoMovieMotionEvent): Pick<IAutoMovieMotionEvent, "name" | "time"> => ({ name, time })),
    },
  };
}

/**
 * Each named strike is a row of the punch, the close strike, the foot strike,
 * the kick or the knee.
 *
 * Scenarios:
 *
 * 1. The punches fix the technique and the hand: jab and cross straight,
 *    the hooks and uppercuts with the hand they name, the chain punches a
 *    vertical fist, the backfist lead, the hammerfist and the palm heel rear.
 * 2. The elbows fix their technique on the rear arm; the headbutt fixes its
 *    technique alone.
 * 3. The foot strikes fix the technique, the leg and any spin or jump; the
 *    meia-lua de frente is the rear crescent and the armada the rear hook
 *    after a whole turn.
 * 4. The kicks fix the round or push technique and the leg; the knees fix the
 *    leg.
 * 5. Each row and its base command name the base command as their family, so
 *    a cut table or a defence that names `punch` reads a jab.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each row family and the parameters it fixes.
 * @evidence contracts/development/testing.md#behavioral-verification Each public row is called on an in-memory standing entry and its plan, or its refusal, is read.
 * @evidence contracts/development/testing.md#independent-expectations Each row's plan is compared with its base command's plan for the parameters written in the test.
 */
describe("AutoMovieMotionHumanStrike rows", () => {
  test("Each named strike is a row of the punch, the close strike, the foot strike, the kick or the knee", async () => {
    const strike = AutoMovieMotionHumanStrike;
    const rows: readonly [string, Prepare, Prepare, object, IAutoMovieMotionTarget][] = [
      ["jab", strike.jab, strike.punch, { technique: "straight", hand: "lead" }, FACE],
      ["cross", strike.cross, strike.punch, { technique: "straight", hand: "rear" }, FACE],
      ["leadHook", strike.leadHook, strike.punch, { technique: "hook", hand: "lead" }, FACE],
      ["rearHook", strike.rearHook, strike.punch, { technique: "hook", hand: "rear" }, FACE],
      ["leadUppercut", strike.leadUppercut, strike.punch, { technique: "uppercut", hand: "lead" }, FACE],
      ["rearUppercut", strike.rearUppercut, strike.punch, { technique: "uppercut", hand: "rear" }, FACE],
      ["chainPunch", strike.chainPunch, strike.punch, { technique: "verticalFist", hand: "lead" }, FACE],
      ["rearChainPunch", strike.rearChainPunch, strike.punch, { technique: "verticalFist", hand: "rear" }, FACE],
      ["backfist", strike.backfist, strike.punch, { technique: "backfist", hand: "lead" }, FACE],
      ["hammerfist", strike.hammerfist, strike.punch, { technique: "hammerfist", hand: "rear" }, FACE],
      ["palmHeel", strike.palmHeel, strike.punch, { technique: "palmHeel", hand: "rear" }, FACE],
      ["horizontalElbow", strike.horizontalElbow, strike.closeStrike, { technique: "horizontalElbow", arm: "rear" }, FACE],
      ["risingElbow", strike.risingElbow, strike.closeStrike, { technique: "risingElbow", arm: "rear" }, FACE],
      ["descendingElbow", strike.descendingElbow, strike.closeStrike, { technique: "descendingElbow", arm: "rear" }, FACE],
      ["spinningElbow", strike.spinningElbow, strike.closeStrike, { technique: "spinningElbow", arm: "rear" }, FACE],
      ["spinningBackfist", strike.spinningBackfist, strike.closeStrike, { technique: "spinningBackfist", arm: "rear" }, FACE],
      ["headbutt", strike.headbutt, strike.closeStrike, { technique: "headbutt" }, FACE],
      ["sideKick", strike.sideKick, strike.footStrike, { technique: "side", leg: "lead" }, TRUNK],
      ["backKick", strike.backKick, strike.footStrike, { technique: "back", leg: "rear" }, TRUNK],
      ["hookKick", strike.hookKick, strike.footStrike, { technique: "hook", leg: "lead" }, TRUNK],
      ["crescentKick", strike.crescentKick, strike.footStrike, { technique: "crescent", leg: "rear" }, TRUNK],
      ["meiaLuaDeFrente", strike.meiaLuaDeFrente, strike.footStrike, { technique: "crescent", leg: "rear" }, TRUNK],
      ["armada", strike.armada, strike.footStrike, { technique: "hook", leg: "rear", spin: true }, TRUNK],
      ["axeKick", strike.axeKick, strike.footStrike, { technique: "axe", leg: "rear" }, TRUNK],
      ["stomp", strike.stomp, strike.footStrike, { technique: "stomp", leg: "rear" }, FLOOR],
      ["legSweep", strike.legSweep, strike.footStrike, { technique: "sweep", leg: "lead" }, FLOOR],
      ["spinningHookKick", strike.spinningHookKick, strike.footStrike, { technique: "hook", leg: "rear", spin: true }, TRUNK],
      ["jumpingSideKick", strike.jumpingSideKick, strike.footStrike, { technique: "side", leg: "lead", jump: true }, TRUNK],
      ["roundKick", strike.roundKick, strike.kick, { technique: "round", leg: "rear" }, TRUNK],
      ["switchKick", strike.switchKick, strike.kick, { technique: "round", leg: "lead" }, TRUNK],
      ["pushKick", strike.pushKick, strike.kick, { technique: "push", leg: "lead" }, TRUNK],
      ["teep", strike.teep, strike.kick, { technique: "push", leg: "rear" }, TRUNK],
      ["leadKnee", strike.leadKnee, strike.knee, { leg: "lead" }, TRUNK],
      ["rearKnee", strike.rearKnee, strike.knee, { leg: "rear" }, TRUNK],
    ];
    const families: ReadonlyMap<Prepare, string> = new Map<Prepare, string>([
      [strike.punch, "punch"],
      [strike.closeStrike, "closeStrike"],
      [strike.footStrike, "footStrike"],
      [strike.kick, "kick"],
      [strike.knee, "knee"],
    ]);
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [name, row, base, fixed, at] of rows) {
      const context = motionActionContext(body, { at }, { seed: `strike-row-${name}` });
      const expected: Result = base({ ...context, params: { at, ...fixed } } as IAutoMovieMotionHumanActionContext<never>);
      assert.deepStrictEqual(
        outline(row(context as IAutoMovieMotionHumanActionContext<never>)),
        outline(expected),
        name,
      );
      if (expected.success)
        assert.equal(expected.value.family, families.get(base), `${name} family`);
    }
  });
});
