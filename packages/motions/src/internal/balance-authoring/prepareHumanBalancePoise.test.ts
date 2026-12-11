import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanBalanceReadingPlacement } from "../balance-reading/prepareHumanBalanceReadingPlacement";
import { HUMAN_BALANCE_POISE_TOLERANCE } from "./HUMAN_BALANCE_POISE_TOLERANCE";
import { prepareHumanBalancePoise } from "./prepareHumanBalancePoise";

/**
 * Dowell and Jarratt's Illinois rule as their 1971 paper states it, on a
 * bracket kept in order: the end kept twice in a row has its stored value
 * halved. Returns the arguments it reads after the two ends.
 */
function dowellJarratt(
  f: (x: number) => number,
  tolerance: number,
  budget: number,
): number[] {
  let low: number = 0;
  let high: number = 1;
  let fLow: number = f(low);
  let fHigh: number = f(high);
  let kept: "low" | "high" | null = null;
  const read: number[] = [];
  for (let i: number = 0; i < budget; ++i) {
    const x: number = (low * fHigh - high * fLow) / (fHigh - fLow);
    read.push(x);
    const value: number = f(x);
    if (Math.abs(value) <= tolerance) break;
    if (value > 0 === fHigh > 0) {
      high = x;
      fHigh = value;
      if (kept === "low") fLow /= 2;
      kept = "low";
    } else {
      low = x;
      fLow = value;
      if (kept === "high") fHigh /= 2;
      kept = "high";
    }
  }
  return read;
}

describe("prepareHumanBalancePoise", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const standing: IAutoMovieMotionHumanPosture = context.entry.posture;
  const place = prepareHumanBalanceReadingPlacement(body);
  const axis: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

  /** The stance slid along +X by `slide(share)` metres; every solved share is logged. */
  const family = (slide: (share: number) => number, log: number[]) =>
    (share: number): IAutoMovieMotionHumanPosture => {
      log.push(share);
      return { ...standing, root: { ...standing.root, x: standing.root.x + slide(share) } };
    };
  const centreX = (posture: IAutoMovieMotionHumanPosture): number => place(posture).centre.x;

  test("solves the same shares, in the same order, as the paper's Illinois rule on a curved family", () => {
    const slide = (share: number): number => 0.3 * share * share * share - 0.05;
    const over: IAutoMovieVector3 = { ...place(standing).centre, x: place(standing).centre.x + 0.07 };
    const log: number[] = [];
    const poised: NonNullable<ReturnType<typeof prepareHumanBalancePoise>["value"]> = requireMotionValue(prepareHumanBalancePoise(context, { posture: family(slide, log), over, axis }));
    const reference: number[] = dowellJarratt(
      (share: number): number => centreX(family(slide, [])(share)) - over.x,
      1e-4,
      30,
    );
    assert.deepEqual(log, [0, 1, ...reference]);
    assert.equal(poised.share, reference[reference.length - 1]);
    assert.ok(Math.abs(centreX(poised.posture) - over.x) <= 1e-4);
  });

  test("reaches a straight family's point in one chord, solving three postures", () => {
    const log: number[] = [];
    const over: IAutoMovieVector3 = { ...place(standing).centre, x: place(standing).centre.x + 0.02 };
    const poised: NonNullable<ReturnType<typeof prepareHumanBalancePoise>["value"]> = requireMotionValue(prepareHumanBalancePoise(context, {
      posture: family((share: number): number => (share - 0.5) * 0.2, log),
      over,
      axis,
    }));
    assert.equal(log.length, 3);
    assert.equal(poised.share, log[2]);
    assert.ok(Math.abs(centreX(poised.posture) - over.x) <= 1e-4);
  });

  test("returns the open end without solving the far end when its centre already lies over the point", () => {
    const log: number[] = [];
    const posture = family((share: number): number => share * 0.2, log);
    const over: IAutoMovieVector3 = place(posture(0)).centre;
    log.length = 0;
    const poised: NonNullable<ReturnType<typeof prepareHumanBalancePoise>["value"]> = requireMotionValue(prepareHumanBalancePoise(context, { posture, over, axis }));
    assert.deepEqual(log, [0]);
    assert.equal(poised.share, 0);
  });

  test("refuses a point the family never reaches, naming the posture", () => {
    const refused: ReturnType<typeof prepareHumanBalancePoise> = prepareHumanBalancePoise(context, {
          posture: family((share: number): number => (share - 0.5) * 0.2, []),
          over: { ...place(standing).centre, x: place(standing).centre.x + 2 },
          axis,
        });
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(refused);
    assert.equal(refused.value, null);
    assert.deepEqual([finding.kind, finding.axis], ["base", "posture"]);
    assert.equal(finding.source?.domain, "constraint");
    assert.equal(finding.source?.kind, "range");
    assert.equal(finding.source?.path, "$input");
  });

  test("refuses a centre that jumps over the point without settling", () => {
    const over: IAutoMovieVector3 = place(standing).centre;
    const refused: ReturnType<typeof prepareHumanBalancePoise> = prepareHumanBalancePoise(context, {
        posture: family((share: number): number => share < 0.5 ? -0.12 : 0.08, []),
        over,
        axis,
      });
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(refused);
    assert.equal(refused.value, null);
    assert.deepEqual([finding.kind, finding.axis], ["base", "posture"]);
    assert.ok(typeof finding.value === "number" && Math.abs(finding.value) > HUMAN_BALANCE_POISE_TOLERANCE);
  });
});
