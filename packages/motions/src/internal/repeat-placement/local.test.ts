import type { IAutoMovieRigidTransform } from "@automovie/interface";
import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { local } from "./local";
import type { ILocal } from "./ILocal";
import { prepareCarried } from "./prepareCarried";

describe("local", () => {
  test("expresses an effector's world frame in its hand bone's local coordinates so prepareCarried recovers the world frame", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const effector = { type: "hand" as const, side: "right" as const, surface: "palm" as const };

    const inHand: ILocal = requireMotionValue(local(ctx, effector, 0));
    const wrist: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(ctx, {
      target: { type: "link", link: "rightHand" },
    })(0));
    const expectedWorld: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(ctx, {
      target: { type: "site", site: "palmRight" },
    })(0));

    const recovered = prepareCarried(inHand)({
      point: wrist.position,
      rotation: wrist.rotation,
      bend: { x: 0, y: 0, z: 0 },
    });
    assert.ok(vclose(recovered.position, expectedWorld.position, 1e-12));
    assert.ok(qclose(recovered.rotation, expectedWorld.rotation, 1e-12));
  });
});
