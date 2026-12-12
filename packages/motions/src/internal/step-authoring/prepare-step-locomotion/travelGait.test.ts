import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanWalkGait, IAutoMovieVector3 } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { travelGait } from "./travelGait";

describe("prepare-step-locomotion/travelGait", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: ReturnType<typeof motionActionContext> = motionActionContext(body, {});
  const gL: number = AutoMovieEngineGravity.STANDARD * body.measure.hipHeight;
  const path: readonly IAutoMovieVector3[] = [{ x: 0, y: 0, z: 2 }];

  test("converts numeric walking speed into its exact Froude number v^2 / (g L)", (): void => {
    const gait: IAutoMovieMotionHumanWalkGait = requireMotionValue(travelGait(context, { mode: "walk", path, speed: 1.2 }, undefined));
    assert.ok(Math.abs(gait.froude - (1.2 ** 2) / gL) < 1e-12);
  });

  test("selects running gaits ordered slow < normal < fast by Froude number", (): void => {
    const slow: IAutoMovieMotionHumanWalkGait = requireMotionValue(travelGait(context, { mode: "run", path, speed: "slow" }, undefined));
    const normal: IAutoMovieMotionHumanWalkGait = requireMotionValue(travelGait(context, { mode: "run", path, speed: "normal" }, undefined));
    const fast: IAutoMovieMotionHumanWalkGait = requireMotionValue(travelGait(context, { mode: "run", path, speed: "fast" }, undefined));
    assert.ok(slow.froude < normal.froude && normal.froude < fast.froude);
  });

  test("refuses non-positive speeds and walking speeds above the Fr = 0.5 transition on speed", (): void => {
    for (const bad of [0, -1, Math.sqrt(gL * 0.5) + 0.5]) {
      const refused: IAutoMovieMotionError = readMotionFinding(
        travelGait(context, { mode: "walk", path, speed: bad }, undefined),
      );
      assert.deepEqual([refused.kind, refused.axis, refused.value], ["parameter", "speed", bad]);
    }
  });
});
