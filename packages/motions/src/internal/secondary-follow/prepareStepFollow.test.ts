import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanPhases } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareStepFollow } from "./prepareStepFollow";
import { readMotionFinding } from "../test/motions/readMotionFinding";

describe("prepareStepFollow", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"),
    {},
  );
  const phases: IAutoMovieMotionHumanPhases<"walk" | "settle" | "start" | "end"> =
    requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "walk", length: 1, fixed: true },
        { name: "settle", length: 0.5, fixed: true },
      ],
    }));

  test("refuses following oneself via the phase window before querying placed actions", (): void => {
    const result: ReturnType<typeof prepareStepFollow> = prepareStepFollow(context, {
      partner: "a",
      anchor: "stride",
      phases,
      start: "walk",
      end: "settle",
    });
    assert.equal(result.value, null);
    assert.partialDeepStrictEqual(readMotionFinding(result), {
      kind: "participant",
      axis: "partner",
      value: "a",
    });
  });

  test("resolves the partner anchor refusal using the caller's phase instants", (): void => {
    const result: ReturnType<typeof prepareStepFollow> = prepareStepFollow(context, {
      partner: "b",
      anchor: "missing-walk",
      phases,
      start: "walk",
      end: "end",
    });
    assert.equal(result.value, null);
    assert.partialDeepStrictEqual(readMotionFinding(result), {
      kind: "participant",
      axis: "anchor",
      value: "missing-walk",
    });
  });
});
