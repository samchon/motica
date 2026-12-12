import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanMartialArt,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { AutoMovieMotionHumanMartialArt } from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { variationBand } from "../internal/test/motions/variationBand";

describe("AutoMovieMotionHumanMartialArt", () => {
  let body: Promise<IAutoMovieMotionHumanBody> | undefined;
  function fixture(): Promise<IAutoMovieMotionHumanBody> {
    return (body ??= humanFixtureBody("m-average"));
  }
  function play(
    performer: IAutoMovieMotionHumanBody,
    params: IAutoMovieMotionHumanMartialArt.IParams,
  ): IAutoMovieMotionHumanPrepared {
    return requireMotionValue(AutoMovieMotionHumanMartialArt.martialArt(
      motionActionContext<IAutoMovieMotionHumanMartialArt.IParams>(performer, params),
    ));
  }
  function at(motion: IAutoMovieMotionHumanPrepared, name: string): number {
    const event = motion.events.find((e): boolean => e.name === name);
    assert.ok(event !== undefined, `${name} is an event`);
    return event.time;
  }

  test("holds the horse stance between ready and relax and returns to the entry", async () => {
    const performer: IAutoMovieMotionHumanBody = await fixture();
    const prepared: IAutoMovieMotionHumanPrepared = play(performer, {
      kind: "horseStance",
      hold: 1,
    });
    // prepare=0.6, hold=1.0, retract=0.6 at the default manner.
    assert.ok(nclose(at(prepared, "ready"), 0.6, 1e-9));
    assert.ok(nclose(at(prepared, "relax"), 1.6, 1e-9));
    assert.ok(nclose(prepared.end, 2.2, 1e-9));
    for (const name of ["stand", "martialArt"])
      assert.deepEqual(
        prepared.interrupts[name]?.map((row) => row.window.start),
        ["relax"],
      );
  });

  test("plants the stepping foot again where its return lands, so the next act enters on both feet", async () => {
    const performer: IAutoMovieMotionHumanBody = await fixture();
    for (const params of [
      { kind: "horseStance", hold: 1 },
      { kind: "frontStance", hold: 0.5 },
      { kind: "frontStance", hold: 0.5, lead: "right" },
    ] as const) {
      const prepared: IAutoMovieMotionHumanPrepared = play(performer, params);
      // A window open at the act's share `ratio`, a terminal one staying open
      // past the end, as the next act's entry reads it.
      const planted = (ratio: number): string[] =>
        prepared.contacts
          .filter(
            ({ kind, start, end }): boolean =>
              kind === "plant" && start <= ratio && (ratio < end || end >= 1),
          )
          .map(({ part }): string => part)
          .sort();
      assert.deepEqual(planted(1), ["leftFoot", "rightFoot"], `${JSON.stringify(params)}: both feet bear at the end`);
      assert.equal(planted(0.5).length, 2, `${JSON.stringify(params)}: both feet bear in the held stance`);
    }
  });

  test("times each chokuZuki punch inside the measured 400 ms", async () => {
    const performer: IAutoMovieMotionHumanBody = await fixture();
    const context = motionActionContext<IAutoMovieMotionHumanMartialArt.IParams>(performer, {
      kind: "chokuZuki",
      count: 2,
    });
    const prepared: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanMartialArt.martialArt(context));
    const use = prepared.variations?.find((u) => u.key === "martialArt.punch");
    assert.ok(use !== undefined, "the punch time is drawn and reported");
    // The draw lies within the cited punch, 0.24 s at novice to 0.2 s at
    // elite (VencesBrito et al. 2011), and its 7 to 2.5 % scatter at this
    // karateka's speed skill.
    const [shortest, longest] = variationBand(context.skill.axes.speed, 0.24, 0.2, [0.07, 0.025]);
    assert.ok(shortest <= use.value && use.value <= longest, `the drawn ${use.value} s punch lies within [${shortest}, ${longest}] s`);
    // prepare=0.6 + (2*2 + 1) punches of the drawn punch time + retract=0.6.
    assert.ok(nclose(prepared.end, 0.6 + 5 * use.value + 0.6, 1e-9));
  });

  test("refuses a non-integer count and a negative hold beside admitted values", async () => {
    const performer: IAutoMovieMotionHumanBody = await fixture();
    assert.ok(play(performer, { kind: "chokuZuki", count: 1 }).end > 0);
    assert.ok(play(performer, { kind: "horseStance", hold: 0 }).end > 0);
    const count: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanMartialArt.martialArt(
      motionActionContext<IAutoMovieMotionHumanMartialArt.IParams>(performer, { kind: "chokuZuki", count: 0.4 }),
    ));
    const hold: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanMartialArt.martialArt(
      motionActionContext<IAutoMovieMotionHumanMartialArt.IParams>(performer, { kind: "horseStance", hold: -0.2 }),
    ));
    assert.deepEqual([count.kind, count.axis], ["parameter", "count"]);
    assert.deepEqual([hold.kind, hold.axis], ["parameter", "hold"]);
  });
});

/**
 * Each practitioner's horse stance is their own, varied by the take and
 * spread by skill (#4875).
 *
 * Scenarios:
 *
 * 1. The same seed and skill replay the same sink.
 * 2. Another take seed draws another sink.
 * 3. Over the same six seeds a novice's sink varies more, relative to its
 *    mean, than an elite's: the drawn scatter is 15 % against 6 %
 *    (provisional band until a measured kiba-dachi sink by skill).
 * 4. At a novice's, a trained and an elite skill each draw lies within the
 *    declared sink at that skill and its scatter there.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the drawn sink, the replay, the seed and skill dependence and the declared band.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the public martialArt template on seeded contexts and reads the plan's reported variations.
 * @evidence contracts/development/testing.md#independent-expectations Replay and seed dependence compare plans with each other; the skill comparison reads each sample's own coefficient of variation; the band is computed from the declared figures written here, not from the plan.
 */
describe("martialArt variation", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");

  /** The drawn horse-stance sink, a share of the thigh. */
  function sink(seed: string, p: number): number {
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanMartialArt.martialArt({
        ...motionActionContext<IAutoMovieMotionHumanMartialArt.IParams>(
          body,
          { kind: "horseStance", hold: 1 },
          { seed },
        ),
        skill: motionActionContext.skill(p, seed),
      }));
    const use = motion.variations?.find((u) => u.key === "martialArt.horse.sink");
    assert.ok(use !== undefined, "the horse-stance sink is drawn and reported");
    return use.value;
  }

  test("replays the same sink for the same seed and skill", () => {
    assert.equal(sink("take", 2 / 3), sink("take", 2 / 3));
  });

  test("draws another sink under another take seed", () => {
    assert.notEqual(sink("take-a", 2 / 3), sink("take-b", 2 / 3));
  });

  test("scatters a novice's sink more than an elite's", () => {
    const spread = (p: number): number => {
      const values: number[] = Array.from({ length: 6 }, (_, i: number): number => sink(`spread-${i}`, p));
      const mean: number = values.reduce((sum: number, v: number): number => sum + v, 0) / values.length;
      const variance: number = values.reduce((sum: number, v: number): number => sum + (v - mean) ** 2, 0) / values.length;
      return Math.sqrt(variance) / mean;
    };
    const novice: number = spread(0);
    const elite: number = spread(1);
    assert.ok(novice > elite, `novice ${novice} elite ${elite}`);
  });

  test("draws each sink within the declared sink's scatter at the skill", () => {
    // The provisional kiba-dachi sink: 0.12 of the thigh at novice to 0.2 at
    // elite, scattered 15 % at novice and 6 % at elite.
    for (const p of [0, 2 / 3, 1]) {
      const [shallowest, deepest] = variationBand(p, 0.12, 0.2, [0.15, 0.06]);
      for (let i: number = 0; i < 6; ++i) {
        const drawn: number = sink(`band-${i}`, p);
        assert.ok(shallowest <= drawn && drawn <= deepest, `skill ${p}: the drawn ${drawn} sink lies within [${shallowest}, ${deepest}]`);
      }
    }
  });
});
