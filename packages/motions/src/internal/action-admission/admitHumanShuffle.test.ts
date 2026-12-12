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
import { admitHumanShuffle } from "./admitHumanShuffle";

function refused(
  result: ReturnType<typeof admitHumanShuffle>,
  expected: Partial<IAutoMovieMotionError>,
): void {
  assert.equal(result.value, null);
  const finding: IAutoMovieMotionError = readMotionFinding(result);
  assert.partialDeepStrictEqual(finding, expected);
}

type Instant = "start" | "move" | "end";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

async function makePhases(): Promise<IAutoMovieMotionHumanPhases<Instant>> {
  const body: IAutoMovieMotionHumanBody = await BODY;
  return requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(motionActionContext(body, {}), {
    phases: [{ name: "move", length: 1, fixed: true, event: false }],
  }));
}

function props(
  phases: IAutoMovieMotionHumanPhases<Instant>,
  overrides: Partial<IAutoMovieMotionHumanStep.IShuffle<Instant>> = {},
): IAutoMovieMotionHumanStep.IShuffle<Instant> {
  return {
    phases,
    travel: { x: 0, y: 0, z: 0.3 },
    start: "start",
    end: "end",
    ...overrides,
  };
}

describe("admitHumanShuffle", () => {
  test("admits travelling steps, pure turns, lead swaps, airborne landings, and valid pivot turns", async (): Promise<void> => {
    const phases: IAutoMovieMotionHumanPhases<Instant> = await makePhases();
    const zero = { x: 0, y: 0, z: 0 };
    assert.ok(
      admitHumanShuffle(props(phases), {
        count: 2,
        travel: { x: 0, y: 0, z: 0.3 },
        turn: 0,
        swap: false,
        airborne: undefined,
      }).success,
    );
    assert.ok(
      admitHumanShuffle(
        props(phases, { travel: zero, pivot: "left", first: "right", free: true }),
        {
          count: 1,
          travel: zero,
          turn: 45,
          swap: false,
          airborne: undefined,
        },
      ).success,
    );
    assert.ok(
      admitHumanShuffle(props(phases, { travel: zero }), {
        count: 1,
        travel: zero,
        turn: 0,
        swap: true,
        airborne: undefined,
      }).success,
    );
    assert.ok(
      admitHumanShuffle(props(phases, { travel: zero }), {
        count: 1,
        travel: zero,
        turn: 0,
        swap: false,
        airborne: "right",
      }).success,
    );
  });

  test("refuses non-integer or non-positive counts", async (): Promise<void> => {
    const phases: IAutoMovieMotionHumanPhases<Instant> = await makePhases();
    for (const count of [0, -1, 1.5])
      refused(
        admitHumanShuffle(props(phases), {
            count,
            travel: { x: 0, y: 0, z: 0.3 },
            turn: 0,
            swap: false,
            airborne: undefined,
          }),
        {
          kind: "parameter",
          axis: "count",
          value: count,
          feasible: {
            kind: "range",
            minimum: 1,
            maximum: null,
            unit: "",
            whole: true,
          },
        },
      );
  });

  test("refuses an inert step, free without pivot, pivoting with travel or swap, and stepping first with the pivot foot", async (): Promise<void> => {
    const phases: IAutoMovieMotionHumanPhases<Instant> = await makePhases();
    const zero = { x: 0, y: 0, z: 0 };

    refused(
      admitHumanShuffle(props(phases, { travel: zero }), {
          count: 1,
          travel: zero,
          turn: 0,
          swap: false,
          airborne: undefined,
        }),
      { kind: "parameter", axis: "travel", value: zero },
    );

    refused(
      admitHumanShuffle(props(phases, { free: true }), {
          count: 1,
          travel: { x: 0, y: 0, z: 0.3 },
          turn: 0,
          swap: false,
          airborne: undefined,
        }),
      { kind: "parameter", axis: "free", value: true },
    );

    for (const shuffle of [
      { count: 1, travel: { x: 0, y: 0, z: 0.2 }, turn: 30, swap: false, airborne: undefined },
      { count: 1, travel: zero, turn: 30, swap: true, airborne: undefined },
    ])
      refused(
        admitHumanShuffle(props(phases, { pivot: "left" }), shuffle),
        { kind: "parameter", axis: "pivot", value: "left" },
      );

    refused(
      admitHumanShuffle(
          props(phases, { travel: zero, pivot: "right", first: "right" }),
          {
            count: 1,
            travel: zero,
            turn: 30,
            swap: false,
            airborne: undefined,
          },
        ),
      { kind: "parameter", axis: "first", value: "right" },
    );
  });
});
