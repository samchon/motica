import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareAuthoredHumanPhaseSequenceResult } from "../phase-clock/prepareAuthoredHumanPhaseSequenceResult";
import { admitHumanShuffleClock } from "./admitHumanShuffleClock";

function refused(
  result: ReturnType<typeof admitHumanShuffleClock>,
  expected: Partial<IAutoMovieMotionError>,
): void {
  assert.equal(result.value, null);
  const finding: IAutoMovieMotionError = readMotionFinding(result);
  assert.partialDeepStrictEqual(finding, expected);
}

type Instant = "start" | "step" | "follow" | "end";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

async function makePhases(): Promise<IAutoMovieMotionHumanPhases<Instant>> {
  const body: IAutoMovieMotionHumanBody = await BODY;
  return requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(motionActionContext(body, {}), {
    phases: [
      { name: "step", length: 0.4, fixed: true, event: false },
      { name: "follow", length: 0.6, fixed: true },
    ],
  }));
}

describe("admitHumanShuffleClock", () => {
  test("admits ordered step and drag follows that fit within the phases", async (): Promise<void> => {
    const phases: IAutoMovieMotionHumanPhases<Instant> = await makePhases();
    const base: IAutoMovieMotionHumanStep.IShuffle<Instant> = {
      phases,
      travel: { x: 0, y: 0, z: 0.3 },
      start: "start",
      end: "follow",
    };
    assert.ok(
      admitHumanShuffleClock(
        {
          ...base,
          follow: { type: "step", start: "follow", end: "end" },
        },
        {
          count: 1,
          lift: 0,
          land: 0.4,
          trail: { start: 0.4, end: 1.0 },
          span: 1.0,
          end: 1.0,
        },
      ).success,
    );
    // A drag follow may begin as early as lift while the lead foot is airborne.
    assert.ok(
      admitHumanShuffleClock(
        {
          ...base,
          follow: { type: "drag", start: "start", end: "end" },
        },
        {
          count: 1,
          lift: 0.1,
          land: 0.5,
          trail: { start: 0.1, end: 0.9 },
          span: 0.8,
          end: 1.0,
        },
      ).success,
    );
  });

  test("refuses reversed primary or follow windows", async (): Promise<void> => {
    const phases: IAutoMovieMotionHumanPhases<Instant> = await makePhases();
    const base: IAutoMovieMotionHumanStep.IShuffle<Instant> = {
      phases,
      travel: { x: 0, y: 0, z: 0.3 },
      start: "start",
      end: "follow",
    };
    refused(
      admitHumanShuffleClock(base, {
          count: 1,
          lift: 0.5,
          land: 0.5,
          trail: undefined,
          span: 0.2,
          end: 1.0,
        }),
      { kind: "parameter", axis: "to", value: "follow" },
    );
    refused(
      admitHumanShuffleClock(
          { ...base, follow: { type: "step", start: "follow", end: "end" } },
          {
            count: 1,
            lift: 0,
            land: 0.4,
            trail: { start: 0.6, end: 0.6 },
            span: 0.6,
            end: 1.0,
          },
        ),
      { kind: "parameter", axis: "follow.to", value: "end" },
    );
  });

  test("refuses a step follow lifting before landing and a drag starting before lifting", async (): Promise<void> => {
    const phases: IAutoMovieMotionHumanPhases<Instant> = await makePhases();
    const base: IAutoMovieMotionHumanStep.IShuffle<Instant> = {
      phases,
      travel: { x: 0, y: 0, z: 0.3 },
      start: "start",
      end: "follow",
    };
    refused(
      admitHumanShuffleClock(
          { ...base, follow: { type: "step", start: "step", end: "end" } },
          {
            count: 1,
            lift: 0.1,
            land: 0.5,
            trail: { start: 0.3, end: 0.8 },
            span: 0.7,
            end: 1.0,
          },
        ),
      {
        kind: "parameter",
        axis: "follow.from",
        value: "step",
        feasible: { kind: "range", minimum: 0.5, maximum: null, unit: "s" },
      },
    );
    refused(
      admitHumanShuffleClock(
          { ...base, follow: { type: "drag", start: "start", end: "end" } },
          {
            count: 1,
            lift: 0.2,
            land: 0.5,
            trail: { start: 0.1, end: 0.8 },
            span: 0.6,
            end: 1.0,
          },
        ),
      {
        kind: "parameter",
        axis: "follow.from",
        value: "start",
        feasible: { kind: "range", minimum: 0.2, maximum: null, unit: "s" },
      },
    );
  });

  test("refuses repeated steps whose total span outlasts the phases, stating the maximum whole count", async (): Promise<void> => {
    const phases: IAutoMovieMotionHumanPhases<Instant> = await makePhases();
    const base: IAutoMovieMotionHumanStep.IShuffle<Instant> = {
      phases,
      travel: { x: 0, y: 0, z: 0.3 },
      start: "start",
      end: "follow",
    };
    // 0.1 + 3 * 0.4 = 1.3 > 1.0; floor((1.0 - 0.1) / 0.4) = 2.
    refused(
      admitHumanShuffleClock(base, {
          count: 3,
          lift: 0.1,
          land: 0.5,
          trail: undefined,
          span: 0.4,
          end: 1.0,
        }),
      {
        kind: "parameter",
        axis: "count",
        value: 3,
        feasible: {
          kind: "range",
          minimum: 1,
          maximum: 2,
          unit: "",
          whole: true,
        },
      },
    );
  });
});
