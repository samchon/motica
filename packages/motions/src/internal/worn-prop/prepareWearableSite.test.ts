import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { testAffordance } from "../test/motions/testAffordance";
import { motionActionContext } from "../test/motions/motionActionContext";
import { ORIGIN } from "../reference-frames/ORIGIN";
import type { IWearableSite } from "./prepare-wearable-site/IWearableSite";
import { prepareWearablePlacement } from "./prepareWearablePlacement";
import { prepareWearableSite } from "./prepareWearableSite";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IPreparedWearablePlacement } from "./prepare-wearable-placement/IPreparedWearablePlacement";

const CAP: IAutoMovieMotionHumanProp = {
  subject: "cap",
  frame: ORIGIN,
  points: {},
  affordances: [testAffordance("wear", "socket", { x: 0, y: 0.03, z: 0.01 })],
};

describe("prepareWearableSite", () => {
  test("turns the wearable about its posture's region at each turn", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { align, place, trunk }: IPreparedWearablePlacement =
      requireMotionValue(prepareWearablePlacement(body, CAP, "crown"));
    const read: (posture: IAutoMovieMotionHumanPosture) => IWearableSite =
      requireMotionValue(prepareWearableSite(body, CAP, "crown"));
    for (const yaw of [0, 120]) {
      const posture: IAutoMovieMotionHumanPosture = motionActionContext(body, {}, { yaw }).entry.posture;
      const site: IWearableSite = read(posture);
      const at: ReturnType<typeof trunk> = trunk(posture);
      for (const turn of [0, 45, 200])
        assert.deepStrictEqual(site.frame(turn), place(at, align(at, posture.yaw), turn));
    }
  });

  test("hands out a fresh copy of the region's point", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const posture: IAutoMovieMotionHumanPosture = motionActionContext(body, {}).entry.posture;
    const site: IWearableSite = requireMotionValue(prepareWearableSite(body, CAP, "crown"))(posture);
    const point: IAutoMovieVector3 = site.point();
    assert.deepStrictEqual(point, requireMotionValue(prepareWearablePlacement(body, CAP, "crown")).trunk(posture).point);
    point.x += 1;
    assert.notDeepStrictEqual(site.point(), point);
  });
});
