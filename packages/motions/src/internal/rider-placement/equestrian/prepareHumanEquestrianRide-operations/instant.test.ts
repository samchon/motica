import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { humanFixtureBody } from "../../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../../test/motions/motionActionContext";
import type { Context } from "./Context";
import { instant } from "./instant";

describe("instant", async () => {
  const body = await humanFixtureBody("m-average");
  const context = (cues: readonly number[]): Context => ({
    ...motionActionContext(body, { on: "horse", duration: 4 }, { offset: 1 }),
    cue: (): ReturnType<Context["cue"]> => ({
      success: true,
      value: cues.map((time: number) => ({ name: "jump", time })),
    }),
  });
  it("reads the one cue inside the ride, ends included", () => {
    assert.deepEqual(instant(context([3]), "jump", "jump"), { success: true, value: 2 });
    assert.deepEqual(instant(context([1]), "jump", "jump"), { success: true, value: 0 });
    assert.deepEqual(instant(context([5]), "jump", "jump"), { success: true, value: 4 });
  });

  it("ignores cues outside the ride and duplicates of the one inside", () => {
    assert.deepEqual(instant(context([0, 3, 3, 9]), "jump", "jump"), { success: true, value: 2 });
  });

  it("refuses a track with no instant or several in the ride", () => {
    for (const cues of [[], [2, 3]]) {
      const result = instant(context(cues), "jump", "jump");
      assert(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.axis, "jump");
      assert.match(result.errors[0]!.reason, new RegExp(`${cues.length} distinct instants`));
    }
  });
});
