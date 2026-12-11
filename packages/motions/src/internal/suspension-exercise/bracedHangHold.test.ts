import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { bracedHangHold } from "./bracedHangHold";
import type { IHangBracedHold } from "../locomotion/IHangBracedHold";
import type { IHangStaged } from "./IHangStaged";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("bracedHangHold", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});

  test("extracts world point, normal, along axis, default grip/bear kind, and ground support for a surface target", () => {
    const turn = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90);
    const target = { type: "site" as const, entity: "bar", site: "left" };
    const held: IHangBracedHold = requireMotionValue(bracedHangHold(
      context,
      {
        effector: { type: "hand", side: "left" },
        target,
        step: true,
      },
      [
        {
          subject: "bar",
          name: "left",
          target,
          frame: (): ReturnType<IHangStaged["frame"]> =>
            ({ success: true, value: { position: { x: 0.2, y: 2.1, z: 0 }, rotation: turn } }),
        },
      ],
    ));
    assert.deepEqual(held.point, { x: 0.2, y: 2.1, z: 0 });
    // +90 deg about +Y keeps +Y normal unchanged and maps +X along to -Z.
    assert.ok(Math.hypot(held.normal.x, held.normal.y - 1, held.normal.z) < 1e-12);
    assert.ok(Math.hypot(held.along.x, held.along.y, held.along.z + 1) < 1e-12);
    assert.equal(held.floor, false);
    assert.equal(held.kind, "grip");
    assert.equal(held.step, true);
    assert.deepEqual(held.support, { kind: "prop", subject: "bar", point: "left" });

    // Foot hold defaults to "bear" and floor surface maps to ground support.
    const foot: IHangBracedHold = requireMotionValue(bracedHangHold(
      context,
      {
        effector: { type: "foot", side: "right" },
        target: { type: "surface", under: { x: 0, y: 0.5, z: 0 } },
      },
      [],
    ));
    assert.equal(foot.floor, true);
    assert.equal(foot.kind, "bear");
    assert.equal(foot.step, false);
    assert.deepEqual(foot.support, { kind: "ground" });
  });
});
