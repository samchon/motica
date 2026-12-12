import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { refuseHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

const identity = { x: 0, y: 0, z: 0, w: 1 };

describe("checkHumanObjectAdmission", async () => {
  const body = await humanFixtureBody("m-average");
  const cabinet: IAutoMovieMotionHumanProp = {
    subject: "cabinet",
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0.6 }, rotation: identity },
    points: {
      knob: {
        point: { x: 0, y: 0.9, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
      },
    },
    affordances: [
      {
        id: "door",
        kind: "hinge",
        frame: { translation: { x: 0, y: 0.9, z: 0 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } },
        extent: null,
        travel: 90,
      },
    ],
  };
  const base = motionActionContext(body, {}, { subject: "alice", offset: 2, props: [cabinet] });
  const context: IAutoMovieMotionHumanActionContext = {
    ...base,
    prop: (name: string) => {
      if (name !== cabinet.subject) throw refuseHumanMissing("prop", name, [cabinet.subject]);
      const reader = base.prop(name);
      return {
        ...reader,
        state: (film: number) => ({ door: film >= 2.5 ? 45 : 0 }),
        holderAt: (film: number) =>
          film >= 3 ? { subject: "bob", side: "right" } : { subject: "alice", side: "left" },
      };
    },
  };

  test("admits matching kind, sites, joint travel within tolerance, and film-time custody while reporting structured failures", () => {
    assert.deepEqual(
      AutoMovieMotionHumanObject.check(context, {
        prop: "cabinet",
        time: 0.5,
        kind: "fixture",
        sites: ["knob", "door"],
        joints: [{ articulation: "door", travel: 45.4 }],
        held: "left",
      }),
      { success: true, value: null },
    );

    const missingProp = AutoMovieMotionHumanObject.check(context, { prop: "ghost" });
    assert.equal(missingProp.success, false);
    if (!missingProp.success) assert.equal(missingProp.errors[0]?.path, "prop");

    const wrongKind = AutoMovieMotionHumanObject.check(context, {
      prop: "cabinet",
      kind: "portable",
    });
    assert.equal(wrongKind.success, false);
    if (!wrongKind.success) assert.equal(wrongKind.errors[0]?.path, "kind");

    const badTravel = AutoMovieMotionHumanObject.check(context, {
      prop: "cabinet",
      time: 0,
      joints: [{ articulation: "door", travel: 45 }],
    });
    assert.equal(badTravel.success, false);
    if (!badTravel.success) assert.equal(badTravel.errors[0]?.path, "joints[0].travel");

    const otherHolder = AutoMovieMotionHumanObject.check(context, {
      prop: "cabinet",
      time: 1.2,
      held: "left",
    });
    assert.equal(otherHolder.success, false);
    if (!otherHolder.success) {
      assert.equal(otherHolder.errors[0]?.path, "held");
      assert.equal(otherHolder.errors[0]?.value, "bob");
    }
    const several = AutoMovieMotionHumanObject.check(context, {
      prop: "cabinet",
      time: 1.5,
      kind: "portable",
      sites: ["missing"],
      joints: [{ articulation: "phantom", travel: 12 }, { articulation: "door", travel: 12 }],
      held: "left",
    });
    assert.ok(!several.success);
    assert.deepEqual(several.errors.map(({ path }) => path), [
      "kind", "sites[0]", "joints[0].articulation", "joints[1].travel", "held",
    ]);
    assert.ok(several.errors.every(({ location }) => location?.filmTime === 3.5 && location.point?.z === 0.6));
  });
});
