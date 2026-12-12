import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanPosture, IAutoMovieMotionInfluence } from "@automovie/interface";

import type { HumanTrunkPoseKneeAtShare } from "../trunk-pose/HumanTrunkPoseKneeAtShare";
import { prepareHumanTrunkCrouchBend } from "./prepareHumanTrunkCrouchBend";

/** The minimum-jerk share s(u) = 10u^3 - 15u^4 + 6u^5 (Flash and Hogan 1985). */
const jerk = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (10 - 15 * u + 6 * (u * u)));

describe("prepareHumanTrunkCrouchBend", () => {
  const influence: IAutoMovieMotionInfluence = { start: 1, end: 3, rise: 1, fall: 1, peak: 1 };
  const posture = { root: { x: 0, y: 0, z: 0 } } as IAutoMovieMotionHumanPosture;
  const record = (): {
    shares: { knee: number; ankle: number; pelvis: number }[];
    pitches: number[];
    atShare: HumanTrunkPoseKneeAtShare;
  } => {
    const shares: { knee: number; ankle: number; pelvis: number }[] = [];
    const pitches: number[] = [];
    const atShare: HumanTrunkPoseKneeAtShare = (beneath, share) => {
      assert.equal(beneath, posture);
      shares.push(share);
      return (pitch: number): IAutoMovieMotionHumanPosture => {
        pitches.push(pitch);
        return beneath;
      };
    };
    return { shares, pitches, atShare };
  };

  test("brings the ankle and the pelvis to their peaks early while the knee rises over the whole descent", () => {
    const { shares, atShare } = record();
    const bend = prepareHumanTrunkCrouchBend(influence, { ankle: 0.25, pelvis: 0.5 }, 12, atShare);
    bend(posture, 1.25);
    // A quarter of the rise: the ankle's own rise (0.25 s) is complete, the
    // pelvis's (0.5 s) is half done, the knee's (1 s) a quarter done.
    assert.deepEqual(shares, [{ knee: jerk(0.25), ankle: 1, pelvis: 0.5 }]);
  });

  test("holds every joint at the influence's peak on the plateau and none outside the window", () => {
    const { shares, atShare } = record();
    const bend = prepareHumanTrunkCrouchBend({ ...influence, peak: 0.5 }, { ankle: 0.25, pelvis: 0.5 }, 12, atShare);
    bend(posture, 2);
    bend(posture, 0.5);
    bend(posture, 3);
    assert.deepEqual(shares, [
      { knee: 0.5, ankle: 0.5, pelvis: 0.5 },
      { knee: 0, ankle: 0, pelvis: 0 },
      { knee: 0, ankle: 0, pelvis: 0 },
    ]);
  });

  test("keys the held share at the closing cut without extending the window", (): void => {
    const { shares, atShare }: ReturnType<typeof record> = record();
    const bend: ReturnType<typeof prepareHumanTrunkCrouchBend> = prepareHumanTrunkCrouchBend(
      { ...influence, peak: 0.5, fall: 0 }, { ankle: 0.25, pelvis: 0.5 }, 12, atShare,
    );
    bend(posture, 3);
    bend(posture, 3.25);
    assert.deepEqual(shares, [
      { knee: 0.5, ankle: 0.5, pelvis: 0.5 },
      { knee: 0, ankle: 0, pelvis: 0 },
    ]);
  });

  test("plays the ascent as the descent reversed", () => {
    const { shares, atShare } = record();
    const bend = prepareHumanTrunkCrouchBend(influence, { ankle: 0.25, pelvis: 0.5 }, 12, atShare);
    bend(posture, 2.75);
    // A quarter of the fall before its end, the mirror of a quarter of the
    // rise: the ankle has not left its peak (its own fall is the last 0.25 s),
    // the pelvis is half down (its last 0.5 s), the knee a quarter of the way
    // from upright.
    assert.deepEqual(shares, [{ knee: jerk(0.25), ankle: 1, pelvis: 0.5 }]);
  });

  test("inclines the trunk by the authored pitch at every second", () => {
    const { pitches, atShare } = record();
    const bend = prepareHumanTrunkCrouchBend(influence, { ankle: 0.25, pelvis: 0.5 }, 17, atShare);
    for (const t of [0, 1.5, 2, 2.5]) bend(posture, t);
    assert.deepEqual(pitches, [17, 17, 17, 17]);
  });
});
