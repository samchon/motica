import { requireMotionValue } from "../test/motions/requireMotionValue";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGesture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { everydayGesture } from "./everydayGesture";

describe("everydayGesture", () => {
  test("prepares, strokes, holds 0.25 s and retracts a nod, and lets a gesture follow from retraction", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanGesture.IParams = { kind: "nod", count: 1, hold: 0.25 };
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(everydayGesture(motionActionContext(body, params)));
    assert.deepEqual(
      plan.events.map(({ name }): string => name),
      ["prepare", "strokeStart", "strokeEnd", "retract"],
    );
    const [prepare, start, end, retract] = plan.events;
    assert.ok(nclose(prepare!.time, 0));
    assert.ok(prepare!.time < start!.time && start!.time < end!.time);
    assert.ok(nclose(retract!.time - end!.time, 0.25));
    assert.ok(retract!.time < plan.end);
    assert.equal(plan.interrupts.gesture?.[0]?.window.start, "retract");
    assert.equal(plan.overlay, true);
  });

  describe("variation", () => {
    const KEYS: readonly string[] = ["gesture.amplitude", "gesture.tempo"];

    async function gesture(seed: string, p: number): Promise<IAutoMovieMotionHumanPrepared> {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
      return requireMotionValue(everydayGesture({
        ...motionActionContext<IAutoMovieMotionHumanGesture.IParams>(body, { kind: "palmsUp" }, { seed }),
        skill: motionActionContext.skill(p, seed),
      }));
    }

    function drawn(plan: IAutoMovieMotionHumanPrepared): number[] {
      return KEYS.map((key: string): number => {
        const use: IAutoMovieMotionHumanVariation.IUse | undefined = plan.variations.find(
          (u: IAutoMovieMotionHumanVariation.IUse): boolean => u.key === key,
        );
        assert.ok(use !== undefined, `${key} is reported`);
        return use.value;
      });
    }

    function strokeStart(plan: IAutoMovieMotionHumanPrepared): number {
      return plan.events.find(({ name }): boolean => name === "strokeStart")!.time;
    }

    test("replays the same gesture for the same seed and skill", async () => {
      const a: IAutoMovieMotionHumanPrepared = await gesture("take", 2 / 3);
      const b: IAutoMovieMotionHumanPrepared = await gesture("take", 2 / 3);
      assert.deepEqual(drawn(a), drawn(b));
      assert.equal(strokeStart(a), strokeStart(b));
    });

    test("sizes and times the gesture differently under another take seed", async () => {
      const a: IAutoMovieMotionHumanPrepared = await gesture("take-a", 2 / 3);
      const b: IAutoMovieMotionHumanPrepared = await gesture("take-b", 2 / 3);
      const da: number[] = drawn(a);
      const db: number[] = drawn(b);
      assert.ok(da.every((x: number, i: number): boolean => x !== db[i]), `${da} vs ${db}`);
      assert.notEqual(strokeStart(a), strokeStart(b));
    });

    test("scatters a novice's gestures more than an elite's", async () => {
      // A striking amplitude varies 12 % for a novice and 3 % for an expert
      // (Bril et al. 2010); a timed interval 7 % and 2.5 % (Wing and
      // Kristofferson 1973). Both quantities are shares of the nominal 1, so
      // the mean distance from 1 over the same seeds measures the scatter.
      function off(xs: readonly number[]): number {
        return xs.reduce((sum: number, x: number): number => sum + Math.abs(x - 1), 0) / xs.length;
      }
      const novice: number[][] = [];
      const elite: number[][] = [];
      for (let i: number = 0; i < 6; ++i) {
        novice.push(drawn(await gesture(`spread-${i}`, 0)));
        elite.push(drawn(await gesture(`spread-${i}`, 1)));
      }
      KEYS.forEach((key: string, k: number): void => {
        const n: number = off(novice.map((d: number[]): number => d[k]!));
        const e: number = off(elite.map((d: number[]): number => d[k]!));
        assert.ok(n > e, `${key}: novice ${n}, elite ${e}`);
      });
    });
  });
});
