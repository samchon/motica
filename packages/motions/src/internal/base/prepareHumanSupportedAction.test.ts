import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";
import { test } from "vitest";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { createHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparedMotion } from "../test/motions/preparedMotion";
import { prepareHumanSupportedAction } from "./prepareHumanSupportedAction";

test("keeps the fitted support when the dependent preparation refuses", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const phases: IAutoMovieMotionHumanPhases<"support" | "work"> =
    requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "support", length: 1, fixed: true },
        { name: "work", length: 1, fixed: true },
      ],
    }));
  const base: IAutoMovieMotionHumanPreparedPart = preparedMotion.part({
    events: [{ name: "supported", time: 0 }],
  });
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "base",
    axis: "support",
    value: "narrow",
    reason: "the fitted support is narrow",
    fix: "choose a wider support",
  }, 0, undefined, "warning");
  const result: ReturnType<typeof prepareHumanSupportedAction> =
    prepareHumanSupportedAction(
      context,
      phases,
      { success: true, value: base, warnings: [warning] },
      (): never => {
        throw createHumanMotionAbort({
          kind: "parameter",
          axis: "work.target",
          value: "missing",
          reason: "the dependent target is absent",
          fix: "name a target",
        });
      },
    );
  assert.ok(!result.success && result.value !== null);
  assert.deepEqual(result.errors.map(({ path }: IAutoMovieMotionError): string => path), ["work.target"]);
  assert.deepEqual(result.warnings, [warning]);
  assert.deepEqual(result.value.events, [{ name: "supported", time: 0 }]);
  const prefix: IAutoMovieMotionHumanPreparedPart & Pick<NonNullable<typeof result.value>, "end"> = {
    ...base, end: 0.5,
  };
  const retained: ReturnType<typeof prepareHumanSupportedAction> = prepareHumanSupportedAction(
    context,
    phases,
    { ...result, value: prefix },
    (): never => assert.fail("the incomplete support cannot carry the dependent part"),
  );
  assert.ok(!retained.success && retained.value !== null);
  assert.equal(retained.value.end, prefix.end);
  assert.deepEqual(retained.value.events, base.events);
  assert.deepEqual(retained.errors, result.errors);
  assert.deepEqual(retained.warnings, [warning]);
});
