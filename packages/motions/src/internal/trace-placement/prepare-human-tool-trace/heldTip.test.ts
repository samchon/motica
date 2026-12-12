import assert from "node:assert/strict";
import { test } from "vitest";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { heldTip } from "./heldTip";

test("a tool that is absent at entry provides no material point", async (): Promise<void> => {
  const result: ReturnType<typeof heldTip> = heldTip(
    motionActionContext(await humanFixtureBody("m-average"), {}, {
      holds: { right: "absent" },
      offset: 2,
    }),
    { type: "held", prop: "absent", site: "tip" },
  );
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0]!.kind, "affordance");
  assert.equal(result.errors[0]!.value, "absent");
  assert.equal(result.errors[0]!.location?.filmTime, 2);
});
