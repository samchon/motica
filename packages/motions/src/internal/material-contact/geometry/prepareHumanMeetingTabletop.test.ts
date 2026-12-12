import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionMeetingKind } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";

import { prepareHumanMeetingTabletop } from "./prepareHumanMeetingTabletop";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("prepareHumanMeetingTabletop", () => {
  const baseKind: IAutoMovieMotionMeetingKind = {
    name: "armWrestle",
    roles: ["first", "second"],
    contacts: {},
    timing: () => ({ ready: 0.3, stroke: 0.8, relax: 1.4 }),
  };

  test("canonicalizes antipodal clasp quaternions to the same key, opposes palm normals, and refuses unseated participants", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const roles = [
      {
        name: "first",
        subject: "a",
        side: "right" as const,
      },
      {
        name: "second",
        subject: "b",
        side: "right" as const,
      },
    ];
    const elbows = {
      first: { prop: "table", point: "padA" },
      second: { prop: "table", point: "padB" },
    };

    const posClasp: IAutoMovieMotionMeetingKind = requireMotionValue(prepareHumanMeetingTabletop(
      ctx,
      {
        kind: "armWrestle",
        roles,
        elbows,
        clasp: {
          type: "world",
          transform: {
            position: { x: 0, y: 0.78, z: 0 },
            rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
          },
        },
      },
      baseKind,
    ));
    const negClasp: IAutoMovieMotionMeetingKind = requireMotionValue(prepareHumanMeetingTabletop(
      ctx,
      {
        kind: "armWrestle",
        roles,
        elbows,
        clasp: {
          type: "world",
          transform: {
            position: { x: 0, y: 0.78, z: 0 },
            rotation: { x: 0, y: -Math.SQRT1_2, z: 0, w: -Math.SQRT1_2 },
          },
        },
      },
      baseKind,
    ));
    assert.equal(posClasp.name, negClasp.name);

    const surfaces = requireMotionValue(posClasp.surfaces!([]));
    assert.ok(
      vclose(
        surfaces.first!.normal,
        {
          x: -surfaces.second!.normal.x,
          y: -surfaces.second!.normal.y,
          z: -surfaces.second!.normal.z,
        },
        1e-12,
      ),
    );

    const bones = body.poseResolution.resolveMap(ctx.entry.pose);
    const posture = { root: ctx.entry.posture.root, yaw: ctx.entry.posture.yaw };
    const refused: ReturnType<NonNullable<IAutoMovieMotionMeetingKind["tabletop"]>> =
        posClasp.tabletop!(
          [
            { name: "first", subject: "a", body, posture, bones, seated: false },
            { name: "second", subject: "b", body, posture, bones, seated: true },
          ],
          { ready: 0.3, stroke: 0.8, relax: 1.4 },
        );
    assert.ok(!refused.success);
    assert.equal(refused.errors[0]?.axis, "roles.first");
  });
});
