import { AutoMovieEngineTransform } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanLadder,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { HumanLadder } from "./HumanLadder";
import { prepareLadderCourse } from "./prepareLadderCourse";

/** A fixed ladder 0.35 m ahead: ten rungs at 0.3 m (OSHA 1910.23(b)(2)). */
const LADDER: IAutoMovieMotionHumanProp = {
  subject: "ladder",
  frame: {
    position: { x: 0, y: 0, z: 0.35 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  },
  points: {},
  affordances: Array.from(
    { length: 10 },
    (_: unknown, i: number): IAutoMovieAffordance => ({
      id: `rung${i + 1}`,
      kind: "bar",
      frame: AutoMovieEngineTransform.of(
        { x: 0, y: 0.3 * (i + 1), z: 0 },
        { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
      ),
      extent: null,
      grip: "power",
      aperture: 0.03,
      length: 0.41,
    }),
  ),
  fixed: true,
};

const SEEDS: readonly string[] = ["s1", "s2", "s3", "s4", "s5", "s6"];

let body: IAutoMovieMotionHumanBody;
beforeAll(async (): Promise<void> => {
  body = await humanFixtureBody("m-average");
});

/** The seconds of each limb's beat, from `handsOn` to the last contact. */
function beats(seed: string, skill: number): number[] {
  const context: IAutoMovieMotionHumanActionContext = {
    ...motionActionContext(body, {}, { seed, props: [LADDER] }),
    skill: motionActionContext.skill(skill, seed),
  };
  const ladder: IAutoMovieMotionHumanLadder.ILadder = requireMotionValue(HumanLadder(
    context,
    "ladder",
  ));
  const events: readonly IAutoMovieMotionEvent[] = requireMotionValue(prepareLadderCourse(
    context,
    "ladder",
    ladder,
    3,
    "rungs",
  )).phases.events();
  const times: number[] = events
    .filter(
      (event: IAutoMovieMotionEvent): boolean =>
        event.name === "handsOn" || /Contact\d+$/.test(event.name),
    )
    .map((event: IAutoMovieMotionEvent): number => event.time)
    .sort((a: number, b: number): number => a - b);
  return times.slice(1).map((time: number, i: number): number => time - times[i]!);
}

/** The coefficient of variation of the values. */
function cv(values: readonly number[]): number {
  const mean: number = values.reduce((a, b) => a + b, 0) / values.length;
  const variance: number =
    values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

describe("prepareLadderCourse", () => {
  test("times each of the twelve beats as its own trial of the climber's cadence", () => {
    const novice: number[] = beats("s1", 0);
    assert.equal(novice.length, 12);
    assert.ok(
      new Set(novice.map((beat: number): string => beat.toFixed(6))).size > 1,
      `a novice's beats are uneven: ${novice.join(", ")}`,
    );
  });

  test("replays a seed and moves the beats with another", () => {
    assert.deepEqual(beats("s1", 0.5), beats("s1", 0.5));
    assert.notDeepEqual(beats("s1", 0.5), beats("s2", 0.5));
  });

  test("climbs slower and less evenly as a novice than as an elite", () => {
    const novice: number[] = SEEDS.flatMap((seed: string) => beats(seed, 0));
    const elite: number[] = SEEDS.flatMap((seed: string) => beats(seed, 1));
    const mean = (values: readonly number[]): number =>
      values.reduce((a, b) => a + b, 0) / values.length;
    // Barron et al. 2017: 17 rungs a minute slowest, 34.5 fastest, four beats a rung.
    assert.ok(
      Math.abs(mean(novice) - 60 / (17 * 4)) < 0.1 * (60 / (17 * 4)),
      `novice mean beat ${mean(novice)}`,
    );
    assert.ok(
      Math.abs(mean(elite) - 60 / (34.5 * 4)) < 0.1 * (60 / (34.5 * 4)),
      `elite mean beat ${mean(elite)}`,
    );
    assert.ok(cv(novice) > cv(elite), `novice ${cv(novice)}, elite ${cv(elite)}`);
  });
});

test("rejects a missing fixture, a portable ladder and out-of-band spacing before planning", (): void => {
  const wide: IAutoMovieMotionHumanProp = {
    ...LADDER,
    affordances: LADDER.affordances!.map((bar: IAutoMovieAffordance, i: number): IAutoMovieAffordance =>
      i !== 1 ? bar : {
        ...bar,
        frame: { ...bar.frame, translation: { ...bar.frame.translation, y: 0.7 } },
      },
    ),
  };
  for (const [props, axis] of [
    [[], "ladder"],
    [[{ ...LADDER, fixed: false }], "ladder"],
    [[wide], "spacing"],
  ] as const) {
    const result: ReturnType<typeof HumanLadder> = HumanLadder(
      motionActionContext(body, {}, { props: [...props], offset: 3 }), "ladder",
    );
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]!.axis, axis);
    assert.equal(result.errors[0]!.location?.filmTime, 3);
  }
});
