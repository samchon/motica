import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { HUMAN_MEETING_KINDS } from "./HUMAN_MEETING_KINDS";
import { motionHumanMeetingKind } from "./motionHumanMeetingKind";

describe("motionHumanMeetingKind", async () => {
  const body = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});

  function roleAt(
    name: string,
    subject: string,
    z: number,
    yaw: number,
    person: IAutoMovieMotionHumanBody = body,
  ): IAutoMovieMotionMeetingRole {
    const entry = motionActionContext(person, {}).entry.posture;
    const posture = {
      ...entry,
      root: { x: 0, y: entry.root.y, z },
      yaw,
    };
    const pose = AutoMovieMotionHumanPosture.prepareDisplay(person)(posture);
    const bones = person.poseResolution.resolveMap(pose);
    return {
      name,
      subject,
      body: person,
      posture: { root: posture.root, yaw },
      bones,
      entry: { posture, pose },
    };
  }

  /**
   * The upper arm's elevation from hanging, degrees, of a role's right arm
   * meeting `contact`: the two-link arm with its elbow dropped below the
   * shoulder-to-contact line (law of cosines).
   */
  function elevation(role: IAutoMovieMotionMeetingRole, contact: IAutoMovieVector3): number {
    const shoulder = role.bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const upper: number = role.body.measure.upperArm;
    const lower: number = role.body.measure.forearm + role.body.measure.hand / 2;
    const line = AutoMovieEngineVector3.subtract(contact, shoulder);
    const length: number = AutoMovieEngineVector3.length(line);
    const fromHanging: number = Math.acos(-line.y / length);
    const bend: number =
      length >= upper + lower ? 0 : Math.acos((upper ** 2 + length ** 2 - lower ** 2) / (2 * upper * length));
    return (Math.abs(fromHanging - bend) * 180) / Math.PI;
  }

  test("returns both cast roles if neither supplies the hand for a hand meeting", (): void => {
    const kind: IAutoMovieMotionMeetingKind = requireMotionValue(motionHumanMeetingKind(
      context, HUMAN_MEETING_KINDS.backToBack, {
        kind: "lowFive",
        roles: [
          { name: "first", subject: "alice", side: "right" },
          { name: "second", subject: "bob", side: "left" },
        ],
      },
    ));
    assert.ok(kind.surfaces !== undefined);
    const result: IAutoMovieMotionMeetingKind.ISurfaceResult = kind.surfaces([
      roleAt("first", "alice", 0, 0), roleAt("second", "bob", 0.7, 180),
    ]);
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(finding.axis, "roles");
    assert.deepEqual(finding.value, [
      { name: "first", subject: "alice" }, { name: "second", subject: "bob" },
    ]);
    assert.match(finding.reason, /hand contact/);
  });

  test("places symmetric hand meetings midway between equal bodies, enforces same-side handshakes, and refuses out-of-reach gaps", () => {
    const kind = requireMotionValue(motionHumanMeetingKind(context, HUMAN_MEETING_KINDS.lowFive, {
      kind: "lowFive",
      hold: 0.4,
      roles: [
        { name: "initiator", subject: "alice", side: "right" },
        { name: "responder", subject: "bob", side: "left" },
      ],
    }));
    assert.equal(kind.name, "lowFive:initiator=right,responder=left:0.4");

    const alice = roleAt("initiator", "alice", 0, 0);
    const bob = roleAt("responder", "bob", 0.7, 180);
    assert.ok(kind.surfaces !== undefined);
    const surfaces = requireMotionValue(kind.surfaces([alice, bob]));
    assert.ok(vclose(surfaces.initiator!.point, surfaces.responder!.point, 1e-12));
    assert.ok(nclose(surfaces.initiator!.point.z, 0.35, 1e-6));
    assert.deepEqual(surfaces.initiator!.normal, { x: 0, y: 1, z: 0 });
    assert.deepEqual(surfaces.responder!.normal, { x: 0, y: -1, z: 0 });

    const timed = kind.timing(alice, { initiator: surfaces.initiator!.point });
    assert.ok("success" in timed);
    const timing = requireMotionValue(timed);
    assert.ok(timing.ready > 0);
    assert.equal(timing.stroke, timing.ready);
    assert.ok(nclose(timing.relax - timing.stroke, 0.4, 1e-12));

    // Handshake refuses mismatched left/right hand sides.
    const mismatchedShake = requireMotionValue(motionHumanMeetingKind(
      context,
      HUMAN_MEETING_KINDS.handshake,
      {
        kind: "handshake",
        roles: [
          { name: "initiator", subject: "alice", side: "right" },
          { name: "responder", subject: "bob", side: "left" },
        ],
      },
    ));
    assert.ok(mismatchedShake.surfaces !== undefined);
    const mismatch = mismatchedShake.surfaces([alice, bob]);
    assert.equal(readMotionFinding(mismatch).path, "roles");
    assert.equal(Object.keys(mismatch.value ?? {}).length, 2);

    // Out-of-reach separation refuses with kind "reach".
    const distant = kind.surfaces([alice, roleAt("responder", "bob", 3.5, 180)]);
    assert.equal(readMotionFinding(distant).kind, "reach");
    assert.equal(distant.value, null);
  });

  test("keeps both upper arms of a tall and a small partner's handshake within RULA's 45 degree band, whichever role is first (#4904)", async () => {
    const tall = await humanFixtureBody("m-tall");
    const small = await humanFixtureBody("f-small");
    const shake = requireMotionValue(motionHumanMeetingKind(context, HUMAN_MEETING_KINDS.handshake, {
      kind: "handshake",
      roles: [
        { name: "initiator", subject: "tom", side: "right" },
        { name: "responder", subject: "sue", side: "right" },
      ],
    }));
    const tom = roleAt("initiator", "tom", 0, 0, tall);
    const sue = roleAt("responder", "sue", 0.8, 180, small);
    const met = requireMotionValue(shake.surfaces!([tom, sue]));
    const point = met.initiator!.point;
    // The mean of the two waist heights lifts the small partner's arm past
    // the band (the issue's 45.5 degrees); the placed contact does not.
    assert.ok(elevation(tom, point) <= 45, `the tall partner's upper arm rises ${elevation(tom, point)} degrees`);
    assert.ok(elevation(sue, point) <= 45, `the small partner's upper arm rises ${elevation(sue, point)} degrees`);
    assert.ok(vclose(requireMotionValue(shake.surfaces!([sue, tom])).initiator!.point, point, 1e-9), "the contact is the same whichever role plans first");
  });
});
