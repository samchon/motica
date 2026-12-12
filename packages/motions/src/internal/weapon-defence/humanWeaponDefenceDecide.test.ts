import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineRandom } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanDefenceOutcome,
  IAutoMovieMotionHumanSkill,
} from "@automovie/interface";

import { motionActionContext } from "../test/motions/motionActionContext";
import { humanWeaponDefenceAnticipation } from "./human-weapon-defence-decide/humanWeaponDefenceAnticipation";
import { humanWeaponDefenceReactions } from "./human-weapon-defence-decide/humanWeaponDefenceReactions";
import { humanWeaponDefenceClassify } from "./humanWeaponDefenceClassify";
import { humanWeaponDefenceDecide } from "./humanWeaponDefenceDecide";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";

const SKILL: IAutoMovieMotionHumanSkill = motionActionContext.skill(0.5, "defence");

const BASE: IAutoMovieMotionHumanDefenceOutcome.IInput = {
  launch: 1,
  hit: 1.6,
  telegraph: 0.5,
  movement: 0.2,
  skill: SKILL,
};

describe("humanWeaponDefenceDecide", () => {
  test("refuses non-positive delivery, non-positive movement, out-of-range telegraph, and stretch bands excluding 1", () => {
    const rng = AutoMovieEngineRandom.createRandom("defence-refuse");
    const cases: readonly [IAutoMovieMotionHumanDefenceOutcome.IInput, string][] = [
      [{ ...BASE, hit: 1 }, "attack.hit"],
      [{ ...BASE, movement: 0 }, "movement"],
      [{ ...BASE, telegraph: 1.2 }, "attack.telegraph"],
      [{ ...BASE, stretch: [1.1, 1.5] }, "attack.stretch"],
      [{ ...BASE, stretch: [0.5, 0.9] }, "attack.stretch"],
    ];
    for (const [input, axis] of cases) {
      const error: ReturnType<typeof readMotionFinding> = readMotionFinding(humanWeaponDefenceDecide(input, rng));
      assert.ok(error.kind === "parameter" &&
          error.axis === axis);
    }
  });

  test("unforced decision satisfies start = launch + reaction - lead * telegraph and classifies margin", () => {
    const decision: IAutoMovieMotionHumanDefenceOutcome.IDecision = requireMotionValue(humanWeaponDefenceDecide(BASE, AutoMovieEngineRandom.createRandom("unforced-1")));
    assert.equal(decision.stretch, 1);
    assert.equal(decision.hit, BASE.hit);
    assert.ok(
      Math.abs(decision.start - (BASE.launch + decision.reaction - decision.lead * BASE.telegraph)) < 1e-12,
    );
    assert.ok(Math.abs(decision.margin - (BASE.hit - (decision.start + BASE.movement))) < 1e-12);
    assert.equal(decision.outcome, humanWeaponDefenceClassify(decision.margin, BASE.movement));
  });

  test("forced outcome keeps reaction and anticipation inside plausible skill bands and stretches attack when needed", () => {
    const [rLow, rHigh] = humanWeaponDefenceReactions(SKILL);
    const [aLow, aHigh] = humanWeaponDefenceAnticipation(SKILL);
    const stretched: IAutoMovieMotionHumanDefenceOutcome.IDecision = requireMotionValue(humanWeaponDefenceDecide(
      { ...BASE, hit: 1.32, movement: 0.25, stretch: [0.7, 2.0] },
      AutoMovieEngineRandom.createRandom("forced-in-time"),
      "inTime",
    ));
    assert.equal(stretched.outcome, "inTime");
    assert.ok(stretched.margin >= 0);
    assert.ok(stretched.stretch >= 1 && stretched.stretch <= 2);
    assert.ok(stretched.reaction >= rLow - 1e-12 && stretched.reaction <= rHigh + 1e-12);
    assert.ok(stretched.lead >= aLow - 1e-12 && stretched.lead <= aHigh + 1e-12);
    assert.ok(Math.abs(stretched.hit - (BASE.launch + 0.32 * stretched.stretch)) < 1e-12);
  });

  test("refuses an unreachable forced outcome with the reachable alternatives", () => {
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(humanWeaponDefenceDecide(
          { ...BASE, hit: 1.05, movement: 0.3, stretch: [1, 1] },
          AutoMovieEngineRandom.createRandom("unreachable"),
          "inTime",
        ));
      assert.ok(error.kind === "parameter" &&
        error.axis === "outcome" &&
        error.value === "inTime" &&
        error.feasible?.kind === "alternatives" &&
        error.feasible.values.includes("fail"));
  });

  test("starts no earlier than the defender is free", () => {
    const [, rHigh] = humanWeaponDefenceReactions(SKILL);
    // Free 10 ms after the slowest plausible reaction with no lead, so the
    // movement waits for it whatever the draw; the contact comes 0.05 s before
    // a movement started then ends, a margin of -0.05 s: late, within half the
    // 0.2 s movement.
    const free: number = BASE.launch + rHigh + 0.01;
    const busy: IAutoMovieMotionHumanDefenceOutcome.IInput = {
      ...BASE,
      hit: free + BASE.movement - 0.05,
      earliest: free,
    };
    for (const seed of ["busy-1", "busy-2", "busy-3"]) {
      const decision: IAutoMovieMotionHumanDefenceOutcome.IDecision = requireMotionValue(humanWeaponDefenceDecide(busy, AutoMovieEngineRandom.createRandom(seed)));
      assert.ok(Math.abs(decision.start - free) < 1e-12, `${seed} starts at ${decision.start} s`);
      assert.ok(Math.abs(decision.margin + 0.05) < 1e-12, `${seed} margin ${decision.margin} s`);
      assert.equal(decision.outcome, "late");
    }
    // A forced in-time defence refuses with late as the one alternative, and
    // a forced late one starts exactly when the defender is free.
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(humanWeaponDefenceDecide(busy, AutoMovieEngineRandom.createRandom("busy-forced"), "inTime"));
      assert.ok(error.axis === "outcome" &&
        error.feasible?.kind === "alternatives" &&
        error.feasible.values.join() === "late");
    const late: IAutoMovieMotionHumanDefenceOutcome.IDecision = requireMotionValue(humanWeaponDefenceDecide(busy, AutoMovieEngineRandom.createRandom("busy-late"), "late"));
    assert.equal(late.outcome, "late");
    assert.ok(Math.abs(late.start - free) < 1e-12, `the late defence starts at ${late.start} s`);
  });
});
