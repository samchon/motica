import assert from "node:assert/strict";
import { test } from "vitest";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { prepareScreen } from "./prepareScreen";

test("a missing swipe target has no glass at the stroke opening", async (): Promise<void> => {
  const result: ReturnType<typeof prepareScreen> = prepareScreen(
    motionActionContext(await humanFixtureBody("m-average"), {}, { offset: 2 }),
    {
      side: "right",
      screen: { type: "site", entity: "absent", site: "glass" },
      from: 0.25,
      to: -0.25,
      start: 0.5,
      end: 1,
      duration: 1.5,
    },
  );
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0]!.kind, "affordance");
  assert.equal(result.errors[0]!.value, "absent");
  assert.equal(result.errors[0]!.location?.filmTime, 2.5);
});
