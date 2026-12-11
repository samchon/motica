import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { preparedMotion } from "../test/motions/preparedMotion";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { prepareCustodyImpactFrame } from "./prepareCustodyImpactFrame";

test("a palm strike reports both absent support sites at their delayed film seconds", async (): Promise<void> => {
  const rail: IAutoMovieMotionHumanProp = {
    subject: "rail",
    frame: {
      position: { x: 1, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
    points: {},
  };
  const { context }: standingPerformanceState.IResult = await standingPerformanceState([rail]);
  const striking: IAutoMovieMotionHumanActionContext = {
    ...context,
    offset: 3,
    beneath: [preparedMotion.part({
      inputs: [
        { name: "lead", target: { type: "site", entity: rail.subject, site: "leftGrip" }, delay: 0.25 },
        { name: "trail", target: { type: "site", entity: rail.subject, site: "rightGrip" }, delay: 0.125 },
      ],
    })],
  };
  const impact: ReturnType<typeof prepareCustodyImpactFrame> =
    prepareCustodyImpactFrame(striking, { type: "hand", side: "right" }, 0.625);
  assert.ok(!impact.success);
  assert.equal(impact.value, null);
  assert.deepEqual(impact.errors.map((error: IAutoMovieMotionError): unknown =>
    error.value,
  ), ["leftGrip", "rightGrip"]);
  assert.deepEqual(impact.errors.map((error: IAutoMovieMotionError): number | undefined =>
    error.location?.filmTime,
  ), [3.375, 3.5]);
});
