import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineGravity,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanStep,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import type { IHumanWalkStep } from "./IHumanWalkStep";
import type { IHumanWalkPlan } from "./IHumanWalkPlan";
import { planHumanWalk } from "./planHumanWalk";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("planHumanWalk", async () => {
  const body = await humanFixtureBody("m-average");
  // A long straight walk gives enough steps to read the timing spread.
  const props: IAutoMovieMotionHumanStep.IMeasureLocomote = {
    mode: "walk",
    path: [{ x: 0, y: 0, z: 40 }],
  };

  function steps(seed: string, p: number): readonly IHumanWalkStep[] {
    const context = {
      ...motionActionContext(body, {}, { seed }),
      skill: motionActionContext.skill(p, seed),
    };
    const planned: IHumanWalkPlan = requireMotionValue(planHumanWalk(context, props));
    return planned.steps;
  }

  function durations(walk: readonly IHumanWalkStep[]): number[] {
    return walk
      .slice(1)
      .map((step: IHumanWalkStep, i: number): number => step.lifts - walk[i]!.lifts);
  }

  // Relative standard deviation of the step durations about their mean.
  function spread(walk: readonly IHumanWalkStep[]): number {
    const d: number[] = durations(walk);
    const mean: number = d.reduce((a, b) => a + b, 0) / d.length;
    const variance: number =
      d.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (d.length - 1);
    return Math.sqrt(variance) / mean;
  }

  test("replays the same steps for the same seed and skill", () => {
    assert.deepEqual(steps("take", 2 / 3), steps("take", 2 / 3));
  });

  test("times the steps differently under another take seed", () => {
    const a: number[] = durations(steps("take-a", 2 / 3));
    const b: number[] = durations(steps("take-b", 2 / 3));
    assert.equal(a.length, b.length);
    assert.ok(a.some((x: number, i: number): boolean => x !== b[i]));
  });

  test("spreads step time by the stride variability of the skill", () => {
    // Stride time varies by 3 % at novice and 1 % at elite (Hausdorff); a
    // step, half a stride, carries sqrt(2) of it.
    const novice: number = spread(steps("spread", 0));
    const elite: number = spread(steps("spread", 1));
    assert.ok(
      novice > 0.6 * Math.SQRT2 * 0.03 && novice < 1.4 * Math.SQRT2 * 0.03,
      `novice ${novice}`,
    );
    assert.ok(
      elite > 0.6 * Math.SQRT2 * 0.01 && elite < 1.4 * Math.SQRT2 * 0.01,
      `elite ${elite}`,
    );
  });

  test("keeps an entrained partner's step times in place of its own draws", () => {
    // Walkers holding hands fall into step (Zivotofsky and Hausdorff 2007).
    const partner: readonly IHumanWalkStep[] = steps("partner", 2 / 3);
    const opening: number = 0.5;
    const entrained: IHumanWalkPlan = requireMotionValue(planHumanWalk(
      motionActionContext(body, {}, { seed: "follower" }),
      {
        ...props,
        entrain: prepareHumanPart({
          events: partner.flatMap((step: IHumanWalkStep, i: number) => [
            { name: `${step.side}ToeOff${i + 1}`, time: opening + step.lifts },
            { name: `${step.side}HeelStrike${i + 1}`, time: opening + step.lands },
          ]),
        }),
      },
    ));
    assert.equal(entrained.steps.length, partner.length);
    entrained.steps.forEach((step: IHumanWalkStep, i: number): void => {
      assert.ok(Math.abs(step.lifts - partner[i]!.lifts) < 1e-12, `step ${i} lifts`);
      assert.ok(Math.abs(step.lands - partner[i]!.lands) < 1e-12, `step ${i} lands`);
    });
    assert.notDeepEqual(
      durations(steps("follower", 2 / 3)),
      durations(entrained.steps),
    );
  });

  test("keeps the swing at 40 % of each stride", () => {
    // A foot swings 40 % of its stride (Perry and Burnfield): 0.8 of a step.
    const walk: readonly IHumanWalkStep[] = steps("swing", 0);
    for (let i: number = 0; i + 1 < walk.length; ++i) {
      const step: IHumanWalkStep = walk[i]!;
      const share: number =
        (step.lands - step.lifts) / (walk[i + 1]!.lifts - step.lifts);
      assert.ok(Math.abs(share - 0.8) < 1e-9, `step ${i}: ${share}`);
    }
  });

  // A short walk, whose step count the rounding moves most.
  const short: IAutoMovieMotionHumanStep.IMeasureLocomote = {
    mode: "walk",
    path: [{ x: 0, y: 0, z: 4 }],
  };

  function plan(): IHumanWalkPlan {
    const planned: IHumanWalkPlan = requireMotionValue(planHumanWalk(
      motionActionContext(body, {}, { seed: "short" }),
      short,
    ));
    return planned;
  }

  test("crosses a short way at the pace's Froude speed", () => {
    // The comfortable pace is Froude 0.25 (Alexander 1984).
    const speed: number = Math.sqrt(
      0.25 * AutoMovieEngineGravity.STANDARD * body.measure.hipHeight,
    );
    const walk: IHumanWalkPlan = plan();
    assert.ok(
      Math.abs(walk.stride / walk.period - speed) < 1e-9,
      `${walk.stride / walk.period} against ${speed}`,
    );
  });

  test("stops the pelvis over the end of the way", () => {
    const walk: IHumanWalkPlan = plan();
    const last: IHumanWalkStep = walk.steps.at(-1)!;
    const pelvis: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      last.middle,
      AutoMovieEngineQuaternion.rotateVector(
        humanPostureHeading({ yaw: last.heading, pitch: 0, roll: 0 }),
        AutoMovieEngineVector3.horizontal(
          body.rest[AutoMovieEngineBoneIndex.hips]!,
        ),
      ),
    );
    assert.ok(
      Math.hypot(pelvis.x - 0, pelvis.z - 4) < 1e-6,
      `pelvis stops at ${JSON.stringify(pelvis)}`,
    );
  });
});
