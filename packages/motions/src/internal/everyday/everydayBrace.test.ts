import { requireMotionValue } from "../test/motions/requireMotionValue";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanBrace,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { BRACE_SECONDS } from "./BRACE_SECONDS";
import { everydayBrace } from "./everydayBrace";

describe("everydayBrace", () => {
  test("braces for the authored hold, BRACE_SECONDS when absent", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [params, hold] of [
      [{}, BRACE_SECONDS],
      [{ hold: 3 }, 3],
    ] as const) {
      const motion = requireMotionValue(everydayBrace(motionActionContext<IAutoMovieMotionHumanBrace.IParams>(body, params)));
      assert.ok(nclose(motion.end, hold), `${motion.end} for ${hold}`);
    }
  });

  test("marks the set instant inside the brace", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const motion = requireMotionValue(everydayBrace(motionActionContext<IAutoMovieMotionHumanBrace.IParams>(body, {})));
    const set = motion.events.find(({ name }) => name === "set");
    assert.ok(set !== undefined && 0 < set.time && set.time < motion.end);
  });

  describe("variation", () => {
    const KEYS: readonly string[] = ["brace.stagger", "brace.knee", "brace.lean"];

    async function brace(seed: string, p: number): Promise<IAutoMovieMotionHumanPrepared> {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
      return requireMotionValue(everydayBrace({
        ...motionActionContext<IAutoMovieMotionHumanBrace.IParams>(body, {}, { seed }),
        skill: motionActionContext.skill(p, seed),
      }));
    }

    function drawn(motion: IAutoMovieMotionHumanPrepared): number[] {
      return KEYS.map((key: string): number => {
        const use: IAutoMovieMotionHumanVariation.IUse | undefined = motion.variations.find(
          (u: IAutoMovieMotionHumanVariation.IUse): boolean => u.key === key,
        );
        assert.ok(use !== undefined, `${key} is reported`);
        return use.value;
      });
    }

    // The nominal stagger, knee and lean (`STAGGER`, `KNEE`, `LEAN`), the
    // same for a novice and an elite.
    const NOMINAL: readonly number[] = [0.3, 25, 10];

    // The mean share each quantity lands from its nominal over the same seeds.
    async function spread(p: number): Promise<number[]> {
      const draws: number[][] = [];
      for (let i: number = 0; i < 6; ++i) draws.push(drawn(await brace(`spread-${i}`, p)));
      return KEYS.map((_: string, k: number): number =>
        draws.reduce((sum: number, d: number[]): number => sum + Math.abs(d[k]! / NOMINAL[k]! - 1), 0) / draws.length,
      );
    }

    test("replays the same stance for the same seed and skill", async () => {
      assert.deepEqual(drawn(await brace("take", 2 / 3)), drawn(await brace("take", 2 / 3)));
    });

    test("sets another stance under another take seed, shown at the set", async () => {
      const a: IAutoMovieMotionHumanPrepared = await brace("take-a", 2 / 3);
      const b: IAutoMovieMotionHumanPrepared = await brace("take-b", 2 / 3);
      const da: number[] = drawn(a);
      const db: number[] = drawn(b);
      assert.ok(da.every((x: number, i: number): boolean => x !== db[i]), `${da} vs ${db}`);
      const set: number = a.events.find(({ name }) => name === "set")!.time;
      function root(motion: IAutoMovieMotionHumanPrepared): number {
        const track = motion.tracks.find(
          (t): t is IAutoMovieMotionHumanPreparedPosture => t.type === "posture",
        )!;
        return track.read(set).root.y;
      }
      assert.ok(Math.abs(root(a) - root(b)) > 1e-4, `${root(a)} vs ${root(b)}`);
    });

    test("sets another stance for another character in the same take", async () => {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
      function character(styleSeed: string): IAutoMovieMotionHumanPrepared {
        return requireMotionValue(everydayBrace({
          ...motionActionContext<IAutoMovieMotionHumanBrace.IParams>(body, {}, { seed: "take" }),
          skill: motionActionContext.skill(2 / 3, "take"),
          styleSeed,
        }));
      }
      const a: number[] = drawn(character("persona-a"));
      const b: number[] = drawn(character("persona-b"));
      assert.ok(a.every((x: number, i: number): boolean => x !== b[i]), `${a} vs ${b}`);
    });

    test("scatters a novice's stance more than an elite's", async () => {
      const novice: number[] = await spread(0);
      const elite: number[] = await spread(1);
      KEYS.forEach((key: string, k: number): void =>
        assert.ok(novice[k]! > elite[k]!, `${key}: novice ${novice[k]} elite ${elite[k]}`),
      );
    });
  });
});
