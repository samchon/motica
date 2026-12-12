import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareSitBalance } from "./prepareSitBalance";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareSitBalance", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const entry = motionActionContext(body, {}).entry;
  const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();

  test("falls back to minimum-jerk travel with the commit/seatContact/seated clock when no balance option is set", () => {
    const context = motionActionContext(body, {
      seat: { at: { x: 0, y: 0.45, z: -0.2 }, yaw: 0, depth: 0.45 },
    });
    const result: NonNullable<ReturnType<typeof prepareSitBalance>["value"]> = requireMotionValue(prepareSitBalance({
      context,
      start: { x: 0, y: 0.9, z: 0 },
      goal: { x: 0, y: 0.45, z: -0.25 },
      yaw0: 0,
      across: 0.8,
      contact: 0.6,
      descent: 0.9,
      duration: 1.2,
      prefix: 0,
      lowered: () => entry.posture,
    }));
    assert.equal(result.window, null);
    assert.deepEqual(
      result.clock.events().map(({ name, time }) => [name, time]),
      [
        ["commit", 0.6],
        ["seatContact", 0.6],
        ["seated", 0.9],
      ],
    );
    assert.ok(Math.abs(result.travel(0.4) - share(0.5)) < 1e-12);
    assert.ok(Math.abs(result.travel(0.8) - 1) < 1e-12);
  });

  test("refuses a balance option whose strategy is not hips", () => {
    const context = motionActionContext(body, {
      seat: { at: { x: 0, y: 0.45, z: -0.2 }, yaw: 0, depth: 0.45 },
      balance: {
        by: "trunk" as const,
        from: { event: "start" },
        to: { event: "seatContact" },
      },
    });
    {
      const finding: IAutoMovieMotionError = readMotionFinding(prepareSitBalance({
          context,
          start: { x: 0, y: 0.9, z: 0 },
          goal: { x: 0, y: 0.45, z: -0.25 },
          yaw0: 0,
          across: 0.8,
          contact: 0.6,
          descent: 0.9,
          duration: 1.2,
          prefix: 0,
          lowered: () => entry.posture,
        }));
      assert.ok(finding.axis === "balance.by" &&
        finding.value === "trunk");
    }
  });
});
