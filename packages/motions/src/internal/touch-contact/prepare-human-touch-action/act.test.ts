import assert from "node:assert/strict";
import {
  describe,
  test,
} from "vitest";
import type {
  IAutoMovieMotionHumanTouch,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
} from "../../../chain/AutoMovieMotionHumanChain";
import {
  AutoMovieMotionHumanPerformance,
} from "../../../perform/AutoMovieMotionHumanPerformance";
import {
  AutoMovieMotionHumanTouch,
} from "../../../touch/AutoMovieMotionHumanTouch";
import {
  humanFixtureBody,
} from "../../test/motions/humanFixtureBody";
import {
  humanMotionChannels,
} from "../../action-channels/humanMotionChannels";
import {
  humanMotionDrives,
} from "../../held-stroke/humanMotionDrives";
import {
  motionActionContext,
} from "../../test/motions/motionActionContext";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

import { act } from "./act";

test("an absent handhold cannot publish a grip or a contact", async (): Promise<void> => {
  const result: ReturnType<typeof act> = act(
    motionActionContext<IAutoMovieMotionHumanTouch.IParams>(await humanFixtureBody("m-average"), {
      kind: "hold",
      hand: "right",
      target: { kind: "prop", subject: "absent", point: "handle" },
    }, { offset: 3 }),
    undefined,
  );
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0]!.kind, "affordance");
  assert.equal(result.errors[0]!.value, "absent");
  assert.equal(result.errors[0]!.location?.filmTime, 3);
});

describe("act", async () => {
  const body = await humanFixtureBody("m-average");

  function perform(params: IAutoMovieMotionHumanTouch.IParams): AutoMovieMotionHumanPerformance {
    return new AutoMovieMotionHumanPerformance({
      seed: "own-arm",
      performers: [
        {
          subject: "a",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [],
      composition: AutoMovieMotionHumanChain.subject("a").play({
        name: "touch",
        template: AutoMovieMotionHumanTouch.touch,
        params,
      }).node,
    });
  }

  test("refuses the hand of the arm its region lies on", () => {
    const [error] = perform({
      target: { kind: "self", region: "forearmLeft" },
      hand: "left",
      kind: "rub",
      count: 1,
    }).errors;
    assert.ok(error?.domain === "motion" &&
      /the left hand cannot touch the forearmLeft on its own arm/.test(error.reason));
  });
});

/**
 * A touch authored for one hand leaves the other hand to the prop it holds.
 *
 * The performance refuses an action that drives a hand holding a prop
 * (`humanMotionDrives`, "touch needs the right hand, which holds ..."). A
 * left-hand rub entered with a hammer in the right hand must therefore drive
 * nothing on the right.
 *
 * Scenarios:
 *
 * 1. A palm rub on a point before the body, `hand: "left"`, entered with the
 *    right hand holding a hammer, drives the left hand and no right channel or
 *    contact.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the occupancy rule, the authored hand and the held prop.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the public touch on a context whose entry holds the prop, and reads the prepared motion with the performance's own occupancy rule.
 * @evidence contracts/development/testing.md#independent-expectations The authored hand alone may move; the held hand's channels and contacts must be absent.
 */
test("a left-hand touch drives nothing of the right hand that holds a prop", async (): Promise<void> => {
  const body = await humanFixtureBody("m-average");
  const params: IAutoMovieMotionHumanTouch.IParams = {
    // A level counter top before the body, as upper-hammer rubs it.
    target: { kind: "point", at: { x: -0.1, y: 0.9, z: 0.4 }, frame: "world", normal: { x: 0, y: 1, z: 0 } },
    kind: "rub",
    effector: "palm",
    hand: "left",
  };
  const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanTouch.touch(
    motionActionContext(body, params, { holds: { right: "hammer" } }),
  ));
  assert.ok(humanMotionDrives(motion, "left"), "the authored left hand touches");
  assert.ok(
    !humanMotionDrives(motion, "right"),
    `the held right hand is driven: tracks ${JSON.stringify(motion.tracks.map((track) => `${track.type}:${humanMotionChannels({ tracks: [track] }).join("|")}`))}, contacts ${JSON.stringify(motion.contacts.map(({ part, kind }) => `${part}:${kind}`))}`,
  );
});

/**
 * Each performer's touch is their own, varied by the take and spread by skill.
 *
 * Scenarios:
 *
 * 1. The same seed and skill replay the same stroke travel and hold.
 * 2. Another take seed draws another travel and hold, and the touch ends at
 *    another second.
 * 3. Over the same six seeds a novice's draws vary more, relative to their
 *    mean, than an elite's.
 * 4. An authored hold is kept and not drawn.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the drawn measures, the replay, the seed and skill dependence and the authored hold.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the public touch template on seeded contexts and reads the plan's reported variations and end.
 * @evidence contracts/development/testing.md#independent-expectations Replay and seed dependence compare plans with each other; the skill comparison reads each sample's own coefficient of variation, independent of the nominal values.
 */
describe("act variation", async () => {
  const body = await humanFixtureBody("m-average");
  const KEYS: readonly string[] = ["touch.rub.travel", "touch.rub.hold"];
  const params: IAutoMovieMotionHumanTouch.IParams = {
    target: { kind: "point", at: { x: -0.1, y: 0.9, z: 0.4 }, frame: "world", normal: { x: 0, y: 1, z: 0 } },
    kind: "rub",
    effector: "palm",
    hand: "left",
  };

  function rub(seed: string, p: number, authored: IAutoMovieMotionHumanTouch.IParams = params): IAutoMovieMotionHumanPrepared {
    return requireMotionValue(AutoMovieMotionHumanTouch.touch({
      ...motionActionContext(body, authored, { seed }),
      skill: motionActionContext.skill(p, seed),
    }));
  }

  function drawn(motion: IAutoMovieMotionHumanPrepared): number[] {
    return KEYS.map((key: string): number => {
      const use = motion.variations.find((u): boolean => u.key === key);
      assert.ok(use !== undefined, `${key} is reported`);
      return use.value;
    });
  }

  test("replays the same stroke and hold for the same seed and skill", () => {
    assert.deepEqual(drawn(rub("take", 2 / 3)), drawn(rub("take", 2 / 3)));
  });

  test("rubs another stroke and hold under another take seed", () => {
    const a: IAutoMovieMotionHumanPrepared = rub("take-a", 2 / 3);
    const b: IAutoMovieMotionHumanPrepared = rub("take-b", 2 / 3);
    const da: number[] = drawn(a);
    const db: number[] = drawn(b);
    assert.ok(da.every((x: number, i: number): boolean => x !== db[i]), `${da} vs ${db}`);
    assert.ok(a.end !== b.end, `the touches end at ${a.end} and ${b.end}`);
  });

  test("scatters a novice's touch more than an elite's", () => {
    // Each measure's coefficient of variation over the same six seeds.
    const spread = (p: number): number[] => {
      const draws: number[][] = Array.from({ length: 6 }, (_, i: number): number[] => drawn(rub(`spread-${i}`, p)));
      return KEYS.map((_: string, k: number): number => {
        const values: number[] = draws.map((d: number[]): number => d[k]!);
        const mean: number = values.reduce((sum: number, v: number): number => sum + v, 0) / values.length;
        const variance: number = values.reduce((sum: number, v: number): number => sum + (v - mean) ** 2, 0) / values.length;
        return Math.sqrt(variance) / mean;
      });
    };
    const novice: number[] = spread(0);
    const elite: number[] = spread(1);
    KEYS.forEach((key: string, k: number): void =>
      assert.ok(novice[k]! > elite[k]!, `${key}: novice ${novice[k]} elite ${elite[k]}`),
    );
  });

  test("keeps an authored hold", () => {
    const motion: IAutoMovieMotionHumanPrepared = rub("take", 2 / 3, { ...params, hold: 0.5 });
    assert.ok(!motion.variations.some(({ key }): boolean => key === "touch.rub.hold"), "the authored hold is not drawn");
  });
});
