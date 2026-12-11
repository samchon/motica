import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanSurface,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { HumanSupportStep } from "./HumanSupportStep";

/** A named but absent tread cannot supply either end of a support transfer. */
for (const end of ["from", "onto"] as const)
  test(`declines a step with a missing ${end} support at entry`, async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSurface.ISupportStepParams> =
      motionActionContext(body, { to: { x: 0, y: 0, z: 1 }, [end]: "tread" }, { offset: 4 });
    const step: ReturnType<typeof HumanSupportStep> = HumanSupportStep(context);
    assert.equal(step.success, false);
    assert.equal(step.value, null);
    const finding: IAutoMovieMotionError = readMotionFinding(step);
    assert.deepEqual(
      [finding.kind, finding.axis, finding.value, finding.location.filmTime],
      ["affordance", "prop", "tread", 4],
    );
  });
