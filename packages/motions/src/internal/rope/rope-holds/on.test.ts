import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieMotionHumanProp } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import type { IOn } from "./IOn";
import { on } from "./on";

describe("on", () => {
  test("expresses world hold offsets relative to the rope site frame and rotates +Y into the local normal", async () => {
    const body = await humanFixtureBody("m-average");
    const quarterZ = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };
    const lineAffordance: IAutoMovieAffordance = {
      id: "line",
      kind: "bar",
      frame: {
        translation: { x: 0, y: 2, z: 0 },
        rotation: quarterZ,
        scale: { x: 1, y: 1, z: 1 },
      },
      extent: null,
      length: 4,
    };
    const ropeProp: IAutoMovieMotionHumanProp = {
      subject: "rope",
      frame: {
        position: { x: 1, y: 0.5, z: -2 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      affordances: [lineAffordance],
    };
    const context = motionActionContext(body, {}, { props: [ropeProp] });

    const holds: IOn = requireMotionValue(on(context, "rope", "line"));
    const worldNormal = { x: 0, y: 0, z: 1 };
    const target = holds.at({ x: 1, y: 3.25, z: -2 }, worldNormal);

    assert.equal(target.type, "offset");
    if (target.type === "offset") {
      assert.deepEqual(target.of, { type: "site", entity: "rope", site: "line" });
      assert.equal(target.axes, "world");
      assert.ok(
        vclose(target.transform.position, { x: 0, y: 0.75, z: 0 }, 1e-12),
      );
      const localNormal = AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(quarterZ),
        worldNormal,
      );
      const turnedUp = AutoMovieEngineQuaternion.rotateVector(
        target.transform.rotation,
        { x: 0, y: 1, z: 0 },
      );
      assert.ok(vclose(turnedUp, localNormal, 1e-12));
    }
  });
});
