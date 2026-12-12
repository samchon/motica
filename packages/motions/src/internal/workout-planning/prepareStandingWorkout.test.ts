import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import type { AutoMovieMotionHumanWorkout } from "../../exercise/AutoMovieMotionHumanWorkout";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareStandingWorkout } from "./prepareStandingWorkout";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const SEEDS: readonly string[] = ["s1", "s2", "s3", "s4", "s5", "s6"];

let body: IAutoMovieMotionHumanBody;
beforeAll(async (): Promise<void> => {
  body = await humanFixtureBody("m-average");
});

/** Each repetition's lowering seconds of five back squats at a seed and skill. */
function lowerings(seed: string, skill: number): number[] {
  const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWorkout.IStanding> =
    {
      ...motionActionContext<AutoMovieMotionHumanWorkout.IStanding>(
        body,
        { kind: "backSquat", count: 5 },
        { seed },
      ),
      skill: motionActionContext.skill(skill, seed),
    };
  const events: readonly IAutoMovieMotionEvent[] =
    requireMotionValue(prepareStandingWorkout(context)).events;
  const at = (name: string): number =>
    events.find((event: IAutoMovieMotionEvent): boolean => event.name === name)!
      .time;
  return [1, 2, 3, 4, 5].map((n: number): number => at(`bottom${n}`) - at(`lower${n}`));
}

/** The spread of the values over their mean. */
function cv(values: readonly number[]): number {
  const mean: number = values.reduce((a, b) => a + b, 0) / values.length;
  return (
    Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length) /
    mean
  );
}

describe("prepareStandingWorkout", () => {
  test("times each repetition as its own trial of the row's pace", () => {
    const reps: number[] = lowerings("s1", 0);
    assert.ok(
      new Set(reps.map((rep: number): string => rep.toFixed(6))).size > 1,
      `a novice's repetitions differ: ${reps.join(", ")}`,
    );
  });

  test("replays a seed and moves the repetitions with another", () => {
    assert.deepEqual(lowerings("s1", 0.5), lowerings("s1", 0.5));
    assert.notDeepEqual(lowerings("s1", 0.5), lowerings("s2", 0.5));
  });

  test("keeps a novice's repetitions less regular than an elite's around the row's 1.8 s", () => {
    const novice: number[] = SEEDS.flatMap((seed: string) => lowerings(seed, 0));
    const elite: number[] = SEEDS.flatMap((seed: string) => lowerings(seed, 1));
    const mean = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / v.length;
    // The back squat's provisional 1.8 s lowering, within one 10 % spread.
    assert.ok(Math.abs(mean(elite) - 1.8) < 0.18, `elite ${mean(elite)} s`);
    assert.ok(cv(novice) > cv(elite), `novice ${cv(novice)}, elite ${cv(elite)}`);
  });
});
