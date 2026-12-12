import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { syntheticHumanPlan } from "../test/motions/synthetic/syntheticHumanPlan";
import { prepareHumanMeetingMesh } from "./prepareHumanMeetingMesh";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareHumanMeetingMesh", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {}, {
    subject: "alice",
    partners: [
      {
        subject: "bob",
        body,
        plan: syntheticHumanPlan({ duration: 2, posture: motionActionContext(body, {}).entry.posture }),
      },
      {
        subject: "carol",
        body,
        plan: syntheticHumanPlan({ duration: 2, posture: motionActionContext(body, {}).entry.posture }),
      },
    ],
  });
  const leadBones = context.body.poseResolution.resolveMap(context.entry.pose);
  const key = { body, bones: leadBones };
  const leadHand = leadBones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
  const followHand = leadBones[AutoMovieEngineBoneIndex.leftHand]!.worldPosition;
  const shift = {
    x: leadHand.x - followHand.x,
    y: leadHand.y - followHand.y,
    z: leadHand.z - followHand.z,
  };
  const followKey = {
    body,
    bones: leadBones.map((bone) =>
      bone === undefined
        ? undefined
        : {
            ...bone,
            worldPosition: {
              x: bone.worldPosition.x + shift.x,
              y: bone.worldPosition.y + shift.y,
              z: bone.worldPosition.z + shift.z,
            },
          },
    ),
  };

  function groupMeeting(
    origin: { x: number; y: number; z: number },
    roles: readonly { name: string; subject: string }[],
  ) {
    return {
      kind: "handshake",
      frame: { origin, yaw: 0 },
      contacts: {},
      instants: { ready: 0.2, stroke: 0.5, relax: 1.5 },
      roles,
      solid: true,
    };
  }

  test("returns the missing cast member before fitting the group", (): void => {
    const result: ReturnType<typeof prepareHumanMeetingMesh> = prepareHumanMeetingMesh(context, {
      type: "group",
      roles: ["lead", "follow", "third"],
      meeting: groupMeeting({ x: 2, y: 0, z: 3 }, [
        { name: "lead", subject: "alice" },
        { name: "follow", subject: "bob" },
        { name: "third", subject: "absent" },
      ]),
      pose: { lead: key, follow: followKey, third: key },
      contacts: [],
    });
    const missing: IAutoMovieMotionError = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.deepEqual([missing.kind, missing.axis, missing.value], ["participant", "performer", "absent"]);
    assert.equal(missing.location?.filmTime, context.offset);
    assert.equal(missing.location?.subject, "absent");
    assert.deepEqual(missing.feasible, { kind: "alternatives", values: ["bob", "carol"] });
  });

  test("adapts a group meeting mesh across distinct performers and places roles in the meeting frame", (): void => {
    const meshed = requireMotionValue(prepareHumanMeetingMesh(context, {
      type: "group",
      roles: ["lead", "follow", "third"],
      meeting: groupMeeting(
        { x: 2, y: 0, z: 3 },
        [
          { name: "lead", subject: "alice" },
          { name: "follow", subject: "bob" },
          { name: "third", subject: "carol" },
        ],
      ),
      pose: { lead: key, follow: followKey, third: key },
      contacts: [
        {
          a: { role: "lead", bone: "rightHand" },
          b: { role: "follow", bone: "leftHand" },
        },
      ],
    }));

    assert.ok("lead" in meshed.roles && "follow" in meshed.roles && "third" in meshed.roles);
    assert.ok(
      vclose(
        meshed.roles.lead!.limbs.rightArm!.point,
        meshed.roles.follow!.limbs.leftArm!.point,
        0.02,
      ),
    );
  });

  test("refuses duplicate role names, duplicate group subjects, and self-contacts", (): void => {
    {
      const finding: IAutoMovieMotionError = readMotionFinding(prepareHumanMeetingMesh(context, {
          type: "group",
          roles: ["lead", "lead", "third"],
          meeting: groupMeeting(
            { x: 0, y: 0, z: 0 },
            [
              { name: "lead", subject: "alice" },
              { name: "third", subject: "carol" },
            ],
          ),
          pose: { lead: key, third: key },
          contacts: [],
        }));
      assert.ok(finding.axis === "roles");
    }
    {
      const finding: IAutoMovieMotionError = readMotionFinding(prepareHumanMeetingMesh(context, {
          type: "group",
          roles: ["lead", "follow", "third"],
          meeting: groupMeeting(
            { x: 0, y: 0, z: 0 },
            [
              { name: "lead", subject: "alice" },
              { name: "follow", subject: "alice" },
              { name: "third", subject: "carol" },
            ],
          ),
          pose: { lead: key, follow: followKey, third: key },
          contacts: [],
        }));
      assert.ok(finding.axis === "roles[1]");
    }
    {
      const finding: IAutoMovieMotionError = readMotionFinding(prepareHumanMeetingMesh(context, {
          type: "group",
          roles: ["lead", "follow", "third"],
          meeting: groupMeeting(
            { x: 0, y: 0, z: 0 },
            [
              { name: "lead", subject: "alice" },
              { name: "follow", subject: "bob" },
              { name: "third", subject: "carol" },
            ],
          ),
          pose: { lead: key, follow: followKey, third: key },
          contacts: [
            {
              a: { role: "lead", bone: "leftHand" },
              b: { role: "lead", bone: "rightHand" },
            },
          ],
        }));
      assert.ok(finding.axis === "contacts[0]");
    }
  });
});
