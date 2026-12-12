import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionFrameTarget, IAutoMovieMotionHumanProp } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { humanStrokeFramed } from "./humanStrokeFramed";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("a missing held site reports the time at which the stroke needs it", async (): Promise<void> => {
  const result: ReturnType<typeof humanStrokeFramed> = humanStrokeFramed(
    motionActionContext(await humanFixtureBody("m-average"), {}, {
      holds: { left: "absent" },
      offset: 4,
    }),
    { type: "held", prop: "absent", site: "tip" },
    0.25,
  );
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0]!.kind, "affordance");
  assert.equal(result.errors[0]!.value, "absent");
  assert.equal(result.errors[0]!.location?.filmTime, 4.25);
});

describe("humanStrokeFramed", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  test("maps hand, foot, and held-prop effectors to site or local offset frame targets and refuses unknown prop sites", async () => {
    const body = await humanFixtureBody("m-average");
    const brush: IAutoMovieMotionHumanProp = {
      subject: "brush",
      frame: { position: { x: 0, y: 1, z: 0 }, rotation: identity },
      points: {
        tip: { point: { x: 0, y: 0.18, z: 0 }, normal: { x: 0, y: 1, z: 0 } },
      },
    };
    const ctx = motionActionContext(
      body,
      {},
      {
        props: [brush],
        holds: { right: "brush" },
        carried: { right: { position: { x: 0, y: 0, z: 0 }, rotation: identity } },
      },
    );

    assert.deepEqual(
      requireMotionValue(humanStrokeFramed(ctx, { type: "hand", side: "left", surface: "palm" })),
      { type: "site", site: "palmLeft" },
    );
    assert.deepEqual(
      requireMotionValue(humanStrokeFramed(ctx, { type: "foot", side: "right", point: "heel" })),
      { type: "site", site: "heelRight" },
    );
    assert.deepEqual(
      requireMotionValue(humanStrokeFramed(ctx, { type: "held", prop: "brush" })),
      { type: "held", prop: "brush" },
    );

    const tipTarget: IAutoMovieMotionFrameTarget = requireMotionValue(humanStrokeFramed(ctx, {
      type: "held",
      prop: "brush",
      site: "tip",
    }));
    assert.equal(tipTarget.type, "offset");
    if (tipTarget.type === "offset") {
      assert.deepEqual(tipTarget.of, { type: "held", prop: "brush" });
      assert.ok(vclose(tipTarget.transform.position, { x: 0, y: 0.18, z: 0 }, 1e-12));
    }

    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(humanStrokeFramed(ctx, {
      type: "held",
      prop: "brush",
      site: "missing",
    }));
    assert.equal(error.axis, "effector.site");
  });
});
