import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { prepareBeneathFrame } from "./prepareBeneathFrame";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareBeneathFrame", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  test("evaluates world and live posture-relative frames and defers missing-entity refusals until read time", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});

    const worldRead = prepareBeneathFrame(ctx, {
      type: "world",
      transform: { position: { x: 1, y: 2, z: 3 }, rotation: identity },
    });
    assert.ok(vclose(requireMotionValue(worldRead(ctx.entry.posture, 0)).position, { x: 1, y: 2, z: 3 }, 1e-12));

    const rootRead = prepareBeneathFrame(ctx, { type: "root" });
    const shifted = { ...ctx.entry.posture, root: { x: 0.4, y: 0.9, z: -0.2 } };
    assert.ok(vclose(requireMotionValue(rootRead(shifted, 0.5)).position, { x: 0.4, y: 0.9, z: -0.2 }, 1e-12));

    const missingPropRead = prepareBeneathFrame(ctx, {
      type: "root",
      entity: "nonexistentProp",
    });
    const missing: ReturnType<typeof missingPropRead> = missingPropRead(ctx.entry.posture, 0);
    assert.equal(missing.success, false);
    assert.equal(missing.value, null);
    assert.equal(missing.errors[0]!.value, "nonexistentProp");
    assert.equal(missing.errors[0]!.location?.filmTime, ctx.offset);
  });
});
