import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanPhasesScaled,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareAuthoredHumanPhaseSequenceResult } from "./prepareAuthoredHumanPhaseSequenceResult";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const HIP_SCALED: IAutoMovieMotionHumanPhasesScaled = {
  type: "scaled",
  by: "hipHeight",
  duration: 0.75,
  reference: 0.75,
};

async function baseContext(): Promise<IAutoMovieMotionHumanActionContext> {
  return motionActionContext(await humanFixtureBody("m-average"), {});
}

function refuses(
  result: ReturnType<typeof prepareAuthoredHumanPhaseSequenceResult<string>>,
  axis: string,
  value: unknown,
): void {
  assert.equal(result.value, null);
  const error: IAutoMovieMotionError = readMotionFinding(result);
  assert.equal(error.kind, "parameter");
  assert.equal(error.axis, axis);
  assert.equal(error.value, value);
}

describe("prepareAuthoredHumanPhaseSequenceResult", (): void => {
  test("opens each phase where the earlier phases' seconds end, at a neutral manner", async (): Promise<void> => {
    const context: IAutoMovieMotionHumanActionContext = await baseContext();
    const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(context, {
      phases: [
        { name: "reach", length: 1 },
        { name: "hold", length: 0.5, still: true },
        { name: "quiet", length: 0.25, event: false },
      ],
    }));
    assert.equal(phases.time("reach"), 0);
    assert.equal(phases.time("hold"), 1);
    assert.equal(phases.time("quiet"), 1.5);
    assert.equal(phases.end, 1.75);
    assert.deepEqual(
      phases.events().map(({ name }: IAutoMovieMotionEvent): string => name),
      ["reach", "hold"],
    );
  });

  test("applies pace to moving and still scaled spans while keeping fixed spans unscaled by pace", async (): Promise<void> => {
    const context: IAutoMovieMotionHumanActionContext = await baseContext();
    const taller: IAutoMovieMotionHumanActionContext = {
      ...context,
      body: {
        ...context.body,
        measure: {
          ...context.body.measure,
          hipHeight: 3,
          thigh: 0.375,
          shank: 0.5,
          stature: 1.75,
        },
      },
    };
    const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(taller, {
      manner: { pace: 2 },
      phases: [
        { name: "move", length: HIP_SCALED },
        {
          name: "plant",
          length: { type: "scaled", by: "legLength", duration: 0.5, reference: 0.21875 },
          fixed: true,
        },
        {
          name: "hold",
          length: { type: "scaled", by: "stature", duration: 2, reference: 7 },
          still: true,
        },
        {
          name: "marker",
          length: { ...HIP_SCALED, duration: 0, reference: Number.MIN_VALUE },
        },
      ],
    }));
    assert.deepEqual(
      [phases.time("plant"), phases.time("hold"), phases.time("marker"), phases.end],
      [0.75, 1.75, 2.25, 2.25],
    );
    assert.equal(phases.uses, undefined);
  });

  test("refuses reserved or repeated names, collapsed sequences, and non-positive scaled references", async (): Promise<void> => {
    const context: IAutoMovieMotionHumanActionContext = await baseContext();
    refuses(
      prepareAuthoredHumanPhaseSequenceResult(context, {
          phases: [
            { name: "a", length: 1 },
            { name: "end", length: 1 },
          ],
        }),
      "phases[1].name", "end",
    );
    refuses(
      prepareAuthoredHumanPhaseSequenceResult(context, {
          phases: [
            { name: "a", length: 1 },
            { name: "b", length: 1 },
            { name: "a", length: -1 },
          ],
        }),
      "phases[2].name", "a",
    );
    refuses(
      prepareAuthoredHumanPhaseSequenceResult(context, {
          phases: [
            { name: "a", length: 0 },
            { name: "b", length: 0 },
          ],
        }),
      "phases", 2,
    );
    refuses(
      prepareAuthoredHumanPhaseSequenceResult(context, {
          phases: [
            { name: "move", length: HIP_SCALED },
            { name: "marker", length: { ...HIP_SCALED, duration: 0, reference: 0 } },
          ],
        }),
      "phases[1].length.reference", 0,
    );
  });
});
