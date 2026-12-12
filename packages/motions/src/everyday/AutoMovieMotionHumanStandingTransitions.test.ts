import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMoviePose,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanStandingTransitions,
} from "../index";
import {
  standingTransitionCueSeconds as second,
} from "../internal/test/motions/everyday/standingTransitionCueSeconds";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("everyday kneeling rows plan", () => {
  /**
   * Each kneeling row of the standing transitions bears on its knee and keeps
   * its own hold and ending.
   *
   * Scenarios, one per row from an m-average standing entry:
   * 1. `takeAKnee` and `kneelBriefly` bear the right knee on the ground by
   *    `kneeContact`, and `kneelSit` by `seatOnHeels`, each no later than
   *    `settled`.
   * 2. `takeAKnee` and `kneelSit` hold 3 s after settling and end kneeling,
   *    never standing again.
   * 3. `kneelBriefly` lifts the knee at least 1 s after settling, stands after
   *    that and ends standing.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names each row's bearing cue, hold and ending.
   * @evidence contracts/development/testing.md#behavioral-verification Calls each public row from a standing entry and reads only its published cues, contacts and ending.
   * @evidence contracts/development/testing.md#independent-expectations The holds of 3 s and 1 s and each ending are the rows' documented contracts, written in the table.
   */
  test("Each kneeling row bears on its knee and keeps its own hold and ending", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rows: readonly [
      "takeAKnee" | "kneelBriefly" | "kneelSit",
      string,
      "kneeling" | "standing",
    ][] = [
      ["takeAKnee", "kneeContact", "kneeling"],
      ["kneelBriefly", "kneeContact", "standing"],
      ["kneelSit", "seatOnHeels", "kneeling"],
    ];
    for (const [row, cue, ends] of rows) {
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanStandingTransitions[row](motionActionContext(body, {})));
      const settled: number = second(plan, "settled");
      assert.ok(second(plan, cue) <= settled, `${row} bears by ${cue}`);
      assert.ok(
        plan.contacts.some(
          ({ part, region, kind, support }) =>
            part === "rightLowerLeg" && region === "kneeRight" && kind === "bear" && support.kind === "ground",
        ),
        `${row} bears the right knee on the ground`,
      );
      assert.equal(plan.ends?.kind, ends, row);
      if (ends === "kneeling") {
        assert.ok(nclose(plan.end - settled, 3), `${row} holds 3 s`);
        assert.ok(!plan.events.some(({ name }) => name === "stood"), `${row} never stands`);
      } else {
        const kneeOff: number = second(plan, "kneeOff");
        assert.ok(kneeOff >= settled + 1 - 1e-9, `${row} holds 1 s`);
        assert.ok(second(plan, "stood") > kneeOff, `${row} stands after the knee lifts`);
      }
    }
  });

  /**
   * `kneelBriefly` ends standing on both feet at every skill.
   *
   * Scenario: from an m-average standing entry at proficiency 0, 2/3 and 1,
   * each foot's last bearing window reaches the act's end, so the act a
   * scene plays next (a walk) enters on both feet. Website run 48434398903's
   * rescue scene found the novice's right foot bearing nothing after it.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the row, the skills and the documented standing ending.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public row from a standing entry at each skill and reads only its published contact windows.
   * @evidence contracts/development/testing.md#independent-expectations A row that ends standing bears on both feet at its end, whatever the skill.
   */
  test("kneelBriefly ends on both feet at every skill", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const p of [0, 2 / 3, 1]) {
      const context = motionActionContext(body, {});
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanStandingTransitions.kneelBriefly({
        ...context,
        skill: motionActionContext.skill(p, "unit"),
      }));
      for (const foot of ["leftFoot", "rightFoot"] as const)
        assert.ok(
          plan.contacts.some(({ part, end }) => part === foot && end >= 1 - 1e-9),
          `at proficiency ${p.toFixed(2)} the ${foot} bears at the end; windows: ${JSON.stringify(plan.contacts.filter(({ part }) => part === foot).map(({ start, end }) => [start, end]))}`,
        );
    }
  });
});

describe("everyday historical standing brace plan", () => {
  /**
   * Verify that the historical impact brace establishes a grounded stagger.
   *
   * Scenarios:
   * 1. One foot bears while the other steps back. Both bear from the set cue.
   * 2. The front ankle holds and the rear ankle moves back by the performer's
   *    drawn stagger, about 30 % of leg length.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the brace's swing support, stride and set cue.
   * @evidence contracts/development/testing.md#behavioral-verification Reads contact windows and displayed ankles from the public brace.
   * @evidence contracts/development/testing.md#independent-expectations The front plant fixes its ankle and the performer's drawn stagger, in leg lengths, sets the rear ankle displacement at set.
   */
  test("Verify that the historical impact brace establishes a grounded stagger", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry = motionActionContext(body, {});
    const braced: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanStandingTransitions.braceForImpact(entry));
    const impact: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanEveryday.brace({
        ...entry,
        params: { kind: "impact" },
      }));
    const set: number = second(braced, "set");
    assert.ok(nclose(set, second(impact, "set")));
    assert.ok(nclose(set, 0.5));
    assert.ok(nclose(braced.end, 1.5));
    assert.deepEqual(braced.interrupts.stand?.[0]?.window, { start: 0, end: 1 });

    function bearing(t: number): string[] {
      const u: number = t / braced.end;
      return braced.contacts
        .filter(({ kind, support, start, end }) =>
          kind === "plant" && support.kind === "ground" && start <= u && u <= end,
        )
        .map(({ part }): string => part);
    }
    const midSwing: readonly string[] = bearing(set / 2);
    assert.equal(midSwing.length, 1);
    const front: AutoMovieHumanSide = midSwing[0] === "leftFoot"
      ? "left"
      : "right";
    const rear: AutoMovieHumanSide = front === "left" ? "right" : "left";
    assert.deepEqual(midSwing, [`${front}Foot`]);
    assert.deepEqual(
      bearing(set).sort((a: string, b: string): number =>
        a < b ? -1 : a > b ? 1 : 0,
      ),
      ["leftFoot", "rightFoot"],
    );

    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, braced);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(
      body,
      entry.entry.pose,
    );
    function pose(t: number): IAutoMoviePose {
      return display(read(t, [], undefined, entry.entry.posture));
    }
    const from = body.poseResolution.resolveMap(pose(0));
    const to = body.poseResolution.resolveMap(pose(set));
    const frontIndex: number = AutoMovieEngineBoneIndex[`${front}Foot`];
    const rearIndex: number = AutoMovieEngineBoneIndex[`${rear}Foot`];
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    assert.ok(
      vclose(
        to[frontIndex]!.worldPosition,
        from[frontIndex]!.worldPosition,
        tolerance,
      ),
    );
    // The stagger is this performer's own draw, in leg lengths.
    const stagger: number | undefined = braced.variations.find(({ key }) => key === "brace.stagger")?.value;
    assert.ok(stagger !== undefined, "the brace reports its drawn stagger");
    const backward: number = from[rearIndex]!.worldPosition.z - to[rearIndex]!.worldPosition.z;
    assert.ok(
      nclose(backward, stagger * (body.measure.thigh + body.measure.shank), tolerance),
      `the rear foot steps back ${backward} m for a stagger of ${stagger} leg lengths`,
    );
  });
});
