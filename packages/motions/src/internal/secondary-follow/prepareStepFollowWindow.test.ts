import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import type { IFollowWindow } from "./IFollowWindow";
import { prepareStepFollowWindow } from "./prepareStepFollowWindow";

/** Follow `b`'s steps placed as `walk`, 0.2 s behind, over 1 s. */
const WINDOW: IFollowWindow = {
  partner: "b",
  anchor: "walk",
  start: 0,
  delay: 0.2,
  holdEnd: 1,
  actionEnd: 1,
};

describe("prepareStepFollowWindow", async () => {
  // Subject `a`, with no placed actions.
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"),
    {},
  );

/** Whether a call refuses the participant at `axis` naming `value`, for `reason` when given. */
function refuses(
  result: ReturnType<typeof prepareStepFollowWindow>,
  axis: string,
  value: unknown,
  reason?: string,
): void {
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  const error = result.errors[0]!;
  assert.equal(error.kind, "participant");
  assert.equal(error.axis, axis);
  assert.equal(error.value, value);
  if (reason !== undefined) assert.equal(error.reason, reason);
}

test("refuses following oneself before reading any schedule", () => {
  refuses(prepareStepFollowWindow(context, { ...WINDOW, partner: "a" }), "partner", "a");
});

test("refuses a partner named without the placed action that holds its steps", () => {
  refuses(prepareStepFollowWindow(context, { ...WINDOW, anchor: undefined }), "anchor", null, "the subject b alone supplies no placed support schedule");
});

test("turns an anchor the performance never placed into a refusal on anchor", () => {
  refuses(prepareStepFollowWindow(context, WINDOW), "anchor", "walk", "A unit context reads no placed action walk");
});
});
