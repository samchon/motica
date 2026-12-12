import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineHingedArmSwivel } from "@automovie/engine";

import type { ISeatedAnkleCrossLegPose } from "../ISeatedAnkleCrossLegPose";
import { liftedAbove } from "./liftedAbove";

describe("liftedAbove", () => {
  const STEP: number = AutoMovieEngineHingedArmSwivel.STEP;
  const ORIGIN: number = 70;
  const end: ISeatedAnkleCrossLegPose = {
    hip: { bone: "rightUpperLeg", flexion: ORIGIN, abduction: -5, twist: null },
    knee: { bone: "rightLowerLeg", flexion: 80, abduction: null, twist: null },
  };
  // A synthetic hinge whose ankle rises one unit per degree turned either way.
  const ankleY = (leg: ISeatedAnkleCrossLegPose): number =>
    Math.abs((leg.hip.flexion ?? 0) - ORIGIN);
  const within = (limit: number) => (leg: ISeatedAnkleCrossLegPose): boolean =>
    Math.abs((leg.hip.flexion ?? 0) - ORIGIN) <= limit &&
    leg.hip.abduction === end.hip.abduction &&
    (leg.hip.twist ?? 0) === 0;

  test("yields half the lift, the full lift, then the highest admitted pose, on each side", () => {
    const poses: ISeatedAnkleCrossLegPose[] = [...liftedAbove(end, 0, 20, within(40), ankleY)];
    const turns: number[] = poses.map((leg) => (leg.hip.flexion ?? 0) - ORIGIN);
    assert.equal(turns.length, 6);
    for (const [index, sign] of [
      [0, 1],
      [3, -1],
    ] as const) {
      const [half, full, top] = turns.slice(index, index + 3).map((turn) => turn * sign);
      // The first turn that lifts the ankle by half the height, then by all of it.
      assert.ok(half! >= 10 && half! - STEP < 10, `${half}`);
      assert.ok(full! >= 20 && full! - STEP < 20, `${full}`);
      // The highest pose the admission allows.
      assert.ok(top! <= 40 && top! + STEP > 40, `${top}`);
    }
  });

  test("keeps the knee while the admitted hip axis lifts the ankle", () => {
    for (const leg of liftedAbove(end, 0, 20, within(40), ankleY)) {
      assert.equal(leg.knee, end.knee);
      assert.equal(leg.hip.abduction, -5);
      assert.equal(leg.hip.bone, "rightUpperLeg");
    }
    const abduct = (leg: ISeatedAnkleCrossLegPose): number =>
      (leg.hip.abduction ?? 0) - (end.hip.abduction ?? 0);
    const onlyAbduction = (leg: ISeatedAnkleCrossLegPose): boolean =>
      leg.hip.flexion === ORIGIN &&
      (leg.hip.twist ?? 0) === 0 &&
      Math.abs(abduct(leg)) <= 40;
    const lateral: ISeatedAnkleCrossLegPose[] = [...liftedAbove(end, 0, 20, onlyAbduction, abduct)];
    assert.equal(lateral.length, 3);
    for (const leg of lateral) {
      assert.ok(abduct(leg) >= 10);
      assert.equal(leg.knee, end.knee);
    }
  });

  test("yields nothing when the admitted arc never lifts the ankle by half the height", () => {
    assert.deepEqual([...liftedAbove(end, 0, 20, within(9), ankleY)], []);
  });

  test("stops a side where the ankle stops rising", () => {
    // Turning the other way lowers the ankle: only the positive side yields.
    const rising = (leg: ISeatedAnkleCrossLegPose): number => (leg.hip.flexion ?? 0) - ORIGIN;
    const turns: number[] = [...liftedAbove(end, 0, 20, within(40), rising)].map(
      (leg) => (leg.hip.flexion ?? 0) - ORIGIN,
    );
    assert.equal(turns.length, 3);
    assert.ok(turns.every((turn) => turn > 0));
  });
});
