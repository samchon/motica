import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSwim,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareSurfaceSwim } from "./prepareSurfaceSwim";

const SEEDS: readonly string[] = ["s1", "s2", "s3", "s4", "s5", "s6"];

let body: IAutoMovieMotionHumanBody;
beforeAll(async (): Promise<void> => {
  body = await humanFixtureBody("m-average");
});

/**
 * A stroke's default cycles on a 1.2 m plane at a seed and skill: three
 * cycles of a repeated stroke, and the one struggle a falter is.
 */
function swim(
  kind: IAutoMovieMotionHumanSwim.Kind,
  seed: string,
  skill: number,
): IAutoMovieMotionHumanPrepared {
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwim.IParams> =
    {
      ...motionActionContext<IAutoMovieMotionHumanSwim.IParams>(
        body,
        { kind, water: 1.2 },
        { seed },
      ),
      skill: motionActionContext.skill(skill, seed),
    };
  return requireMotionValue(prepareSurfaceSwim(context));
}

/** The distance a crawl cycle covers, as the prepared plan reports it. */
function strokeLength(prepared: IAutoMovieMotionHumanPrepared): number {
  const use = prepared.variations.find(
    (entry): boolean => entry.key === "swim.crawl.strokeLength",
  );
  assert.ok(use !== undefined, "the crawl reports its stroke length");
  return use.value;
}

/** The spread of the values over their mean. */
function cv(values: readonly number[]): number {
  const mean: number = values.reduce((a, b) => a + b, 0) / values.length;
  return (
    Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length) /
    mean
  );
}

describe("prepareSurfaceSwim", () => {
  test("replays a seed and moves the cadence with another", () => {
    for (const kind of ["frontCrawl", "treadWater"] as const) {
      assert.equal(swim(kind, "s1", 0.5).end, swim(kind, "s1", 0.5).end, kind);
      assert.notEqual(swim(kind, "s1", 0.5).end, swim(kind, "s2", 0.5).end, kind);
    }
  });

  test("keeps a novice's cadence less regular than an elite's", () => {
    for (const kind of ["frontCrawl", "treadWater"] as const) {
      const novice: number[] = SEEDS.map((seed) => swim(kind, seed, 0).end);
      const elite: number[] = SEEDS.map((seed) => swim(kind, seed, 1).end);
      assert.ok(cv(novice) > cv(elite), `${kind}: novice ${cv(novice)}, elite ${cv(elite)}`);
    }
  });

  test("covers more water a crawl cycle as an elite than as a novice", () => {
    // Kapus et al. 2008: a competitive swimmer covers 2.2 m a cycle and a
    // recreational one 2.0 m at an equal stroke rate.
    const novice: number = strokeLength(swim("frontCrawl", "s1", 0));
    const elite: number = strokeLength(swim("frontCrawl", "s2", 1));
    assert.ok(Math.abs(novice - 2) < 1e-6, `novice ${novice} m a cycle`);
    assert.ok(Math.abs(elite - 2.2) < 1e-6, `elite ${elite} m a cycle`);
  });

  test("ends every surface stroke immersed", () => {
    // As Base.swim does: the next act (treading water, another stroke) enters
    // a body in the water, never one standing.
    for (const kind of ["frontCrawl", "backstroke", "breaststroke", "dogPaddle", "falter"] as const)
      assert.equal(swim(kind, "s1", 0.5).ends?.kind, "immersed", kind);
  });
});
