import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPlay,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("play rock paper scissors plan", () => {
  /**
   * Keep the three pumps and selected rock-paper-scissors sign on a shared count.
   *
   * Scenarios:
   *
   * 1. Each rulebook sign arrives on the same fourth count across different
   *    hands and seeds. The pumping fist stays closed until presentation.
   * 2. Read the sign twice out of order and keep both entry foot plants.
   * 3. Refuse a hand holding a prop and a zero beat beside a free hand at 0.2 s.
   */
  test("Keep the three pumps and selected rock-paper-scissors sign on a shared count", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const common: Omit<AutoMovieMotionHumanPlay.IRockPaperScissors, "side" | "sign"> = {
      beat: 0.2,
      hold: 0.3,
      flexion: 75,
      pump: 15,
    };
    const cases = [
      ["rock", "left", 55, 55],
      ["paper", "right", 0, 0],
      ["scissors", "left", 0, 55],
    ] as const;
    for (const [sign, side, firstTwo, ring] of cases) {
      const context = motionActionContext(
        body,
        { ...common, side, sign },
        { subject: side, offset: 3, seed: sign },
      );
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanPlay.rockPaperScissors(context));
      const cues = [
        ["pump1", 0.2],
        ["pump2", 0.4],
        ["pump3", 0.6],
        ["reveal", 1],
        ["relax", 1.3],
      ] as const;
      assert.deepStrictEqual(plan.events.map(({ name }) => name), cues.map(([name]) => name), "count order");
      for (const [name, time] of cues)
        assert.ok(nclose(plan.events.find((event) => event.name === name)!.time, time, 1e-9), name);
      assert.deepStrictEqual(plan.decisive, "reveal", "decisive sign");
      assert.ok(nclose(plan.end, 1.5, 1e-9), "recovery ends at 1.5 s");
      assert.deepStrictEqual(plan.contacts.map(({ part }) => part), ["leftFoot", "rightFoot"], "the feet keep their plants");
      assert.ok(plan.contacts.every(
          ({ kind, start, end }) => kind === "plant" && start === 0 && end === 1,
        ), "both contacts span the action");
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
      const signAt = (time: number): IAutoMovieMotionHumanPosture["joints"] =>
        read(time, []).joints;
      // WRPSA scissors extends the index and middle fingers and folds the ring.
      for (const time of [1.1, 0.6, 1.1]) {
        const joints: IAutoMovieMotionHumanPosture["joints"] = signAt(time);
        const extended: number = time < 1 ? 55 : firstTwo;
        assert.ok(nclose(joints[`${side}IndexProximal`]![0], extended, 1e-6) &&
            nclose(joints[`${side}MiddleProximal`]![0], extended, 1e-6) &&
            nclose(joints[`${side}RingProximal`]![0], time < 1 ? 55 : ring, 1e-6), `${sign} at ${time} s`);
      }
    }
    const params: AutoMovieMotionHumanPlay.IRockPaperScissors = {
      ...common,
      side: "right",
      sign: "rock",
    };
    const occupied = AutoMovieMotionHumanPlay.rockPaperScissors(
      motionActionContext(body, params, { holds: { right: "cup" } }),
    );
    assert.equal(occupied.success, false);
    assert.equal(occupied.value, null);
    assert.deepStrictEqual([occupied.errors[0]?.kind, occupied.errors[0]?.axis], ["affordance", "side"], "hand occupied");
    const zero = AutoMovieMotionHumanPlay.rockPaperScissors(
      motionActionContext(body, { ...params, beat: 0 }),
    );
    assert.equal(zero.success, false);
    assert.equal(zero.value, null);
    assert.deepStrictEqual([zero.errors[0]?.kind, zero.errors[0]?.axis], ["parameter", "beat"], "zero beat");
  });
});
