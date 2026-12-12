import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanJump,
  IAutoMovieResult,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { planJump } from "./planJump";

const SEEDS: readonly string[] = ["s1", "s2", "s3", "s4", "s5", "s6"];

let body: IAutoMovieMotionHumanBody;
beforeAll(async (): Promise<void> => {
  body = await humanFixtureBody("m-average");
});

/** The take-off, touchdown and settled seconds of a 0.6 m jump at a seed and skill. */
function jump(seed: string, skill: number): Record<string, number> {
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanJump.IParams> =
    {
      ...motionActionContext<IAutoMovieMotionHumanJump.IParams>(
        body,
        { to: { x: 0, y: 0, z: 0.6 } },
        { seed },
      ),
      skill: motionActionContext.skill(skill, seed),
    };
  const events: readonly IAutoMovieMotionEvent[] = requireMotionValue(planJump(context)).events;
  return Object.fromEntries(
    ["takeoff", "touchdown", "settled"].map((name: string): [string, number] => [
      name,
      events.find((event: IAutoMovieMotionEvent): boolean => event.name === name)!.time,
    ]),
  );
}

/** The spread of the values over their mean. */
function cv(values: readonly number[]): number {
  const mean: number =
    values.reduce((a: number, b: number): number => a + b, 0) / values.length;
  return (
    Math.sqrt(values.reduce((a: number, b: number): number => a + (b - mean) ** 2, 0) / values.length) /
    mean
  );
}

describe("planJump", (): void => {
  test("replays a seed and moves the push and the rise with another", (): void => {
    assert.deepEqual(jump("s1", 0.5), jump("s1", 0.5));
    assert.notEqual(jump("s1", 0.5).takeoff, jump("s2", 0.5).takeoff);
  });

  test("keeps the flight to gravity whatever the seed", (): void => {
    const one: Record<string, number> = jump("s1", 0.5);
    const two: Record<string, number> = jump("s2", 0.5);
    assert.ok(
      Math.abs(one.touchdown! - one.takeoff! - (two.touchdown! - two.takeoff!)) < 1e-9,
    );
  });

  test("pushes off quicker and more regularly as an elite than as a novice", (): void => {
    const novice: number[] = SEEDS.map((seed: string): number => jump(seed, 0).takeoff!);
    const elite: number[] = SEEDS.map((seed: string): number => jump(seed, 1).takeoff!);
    function mean(values: readonly number[]): number {
      return values.reduce((a: number, b: number): number => a + b, 0) / values.length;
    }
    assert.ok(mean(novice) > mean(elite), `novice ${mean(novice)} s, elite ${mean(elite)} s`);
    assert.ok(cv(novice) > cv(elite), `novice ${cv(novice)}, elite ${cv(elite)}`);
  });

  test("locates loss of the named takeoff support at the action entry", (): void => {
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanJump.IParams> =
      motionActionContext(body, { to: { x: 0, y: 0, z: 0.6 } }, { subject: "tia", offset: 2 });
    const result: IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> =
      planJump({
        ...context,
        entry: {
          ...context.entry,
          feet: {
            left: { ...context.entry.feet.left, planted: false },
            right: context.entry.feet.right,
          },
        },
      }, "left");
    const finding: IAutoMovieMotionError = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(finding.kind, "base");
    assert.equal(finding.axis, "takeoffFoot");
    assert.equal(finding.value, "left");
    assert.deepEqual(finding.location, { subject: "tia", filmTime: 2 });
  });
});
