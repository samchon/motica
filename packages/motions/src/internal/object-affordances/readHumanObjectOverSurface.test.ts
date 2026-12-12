import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanProp } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";

const identity = { x: 0, y: 0, z: 0, w: 1 };

describe("readHumanObjectOverSurface", async () => {
  const body = await humanFixtureBody("m-average");
  const desk: IAutoMovieMotionHumanProp = {
    subject: "desk",
    fixed: true,
    frame: { position: { x: 1, y: 0.75, z: 2 }, rotation: identity },
    points: {},
    affordances: [
      {
        id: "top",
        kind: "surface",
        width: 1.0,
        depth: 0.6,
        frame: { translation: { x: 0, y: 0, z: 0 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } },
        extent: null,
      },
    ],
  };
  const context = motionActionContext(body, {}, { props: [desk] });

  test("measures signed height and inward edge margin over a surface outline and reports outside distance on miss", () => {
    // Desk top spans x in [0.5, 1.5], z in [1.7, 2.3], y = 0.75.
    const over = AutoMovieMotionHumanObject.over(context, {
      prop: "desk",
      site: "top",
      time: 0,
      target: {
        type: "world",
        transform: { position: { x: 1.35, y: 0.95, z: 2.0 }, rotation: identity },
      },
    });
    assert.equal(over.success, true);
    if (over.success) {
      assert.ok(over.value);
      assert.ok(nclose(over.value.height, 0.2, 1e-12));
      assert.ok(nclose(over.value.inside, 0.15, 1e-12));
    }

    const outside = AutoMovieMotionHumanObject.over(context, {
      prop: "desk",
      site: "top",
      time: 0,
      target: {
        type: "world",
        transform: { position: { x: 1.75, y: 0.85, z: 2.0 }, rotation: identity },
      },
    });
    assert.equal(outside.success, false);
    if (!outside.success) {
      const finding = outside.errors[0]!;
      assert.equal(finding.kind, "reach");
      assert.equal(finding.path, "target");
      assert.ok(nclose(Number(finding.value), 0.25, 1e-12));
      assert.deepEqual(finding.location?.point, { x: 1.75, y: 0.85, z: 2 });
    }
  });
});
