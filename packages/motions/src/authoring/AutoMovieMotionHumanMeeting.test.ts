import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import type { IAutoMovieResult } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanSide,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionMeeting,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanMeeting,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanStep,
} from "../index";
import {
  prepareStandPosture,
} from "../internal/locomotion/prepareStandPosture";
import {
  prepareMotionMeeting,
} from "../internal/meeting-timing/prepareMotionMeeting";
import { motionHumanBody } from "../internal/test/human/motionHumanBody";
import {
  meetingLinkArmBearing,
} from "../internal/test/motions/authoring/meetingLinkArmBearing";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import {
  syntheticHumanPlan,
} from "../internal/test/motions/synthetic/syntheticHumanPlan";

/**
 * Fit an authored clasp for two standing partners 0.75 m apart.
 *
 * 1. Read the closed hand for the later subject and the open hand for the
 *    earlier subject. Both orders choose the same signed forearm clearance.
 * 2. Each wrist places its material palm socket at the authored point within
 *    1e-9 m, the tolerance for composing the rigid transforms.
 * 3. The earlier subject's offered digits stay open. The later closes at
 *    least one digit by more than 0.1 degree, the tolerance for joint angles.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Gives the two hand reads, the clearance agreement and the independent palm and finger tolerances.
 * @evidence contracts/development/testing.md#behavioral-verification Calls Meeting.clasp on two standing entries from a stored body and reads the returned wrist and digit keys.
 * @evidence contracts/development/testing.md#independent-expectations Reconstructs both palm points from the body's socket and returned rigid transforms. Subject order fixes the choice regardless of the input order. Closing changes an offered digit angle.
 */
describe("meeting clasp", () => {
  test("Fit an authored clasp for two standing partners 0.75 m apart", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const gap: number = 0.75;
    const a: IAutoMovieMotionHumanMeeting.IClaspHand = {
      subject: "a",
      body,
      posture: motionActionContext(body, {}, { subject: "a" }).entry.posture,
      palm: { x: 1, y: 0, z: 0 },
      fingers: { x: 0, y: 0, z: 1 },
    };
    const b: IAutoMovieMotionHumanMeeting.IClaspHand = {
      subject: "b",
      body,
      posture: motionActionContext(body, {}, {
        subject: "b",
        at: { x: 0, y: 0, z: gap },
        yaw: 180,
      }).entry.posture,
      palm: { x: -1, y: 0, z: 0 },
      fingers: { x: 0, y: 0, z: -1 },
    };
    const point: IAutoMovieVector3 = {
      x: 0,
      y: body.measure.waistHeight + (a.posture.root.y + b.posture.root.y) / 2,
      z: gap / 2,
    };
    const open: IAutoMovieMotionHumanMeeting.IClasped =
      AutoMovieMotionHumanMeeting.clasp({
        side: "right",
        point,
        amplitude: 0.025,
        hands: [a, b],
        close: false,
      });
    const closed: IAutoMovieMotionHumanMeeting.IClasped =
      AutoMovieMotionHumanMeeting.clasp({
        side: "right",
        point,
        amplitude: 0.025,
        hands: [b, a],
        close: true,
      });
    assert.ok(nclose(open.clearance, closed.clearance, 1e-9), "the paired clearance agrees in both orders");
    for (const { wrist } of [open, closed]) {
      const palm: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        wrist.point,
        AutoMovieEngineQuaternion.rotateVector(
          wrist.rotation,
          body.surfaces.sockets.palmRight.point,
        ),
      );
      assert.ok(vclose(palm, point, 1e-9), "the wrist goal places the material palm");
    }
    assert.ok(nclose(open.fingers.rightIndexProximal![0], 0, 0.1), "the offered hand's index stays straight");
    assert.ok((Object.keys(closed.offered) as AutoMovieHumanoidBone[]).some(
        (bone: AutoMovieHumanoidBone): boolean =>
          !nclose(closed.fingers[bone]![0], closed.offered[bone]![0], 0.1),
      ), "the clasp curls at least one offered digit");

    const fixed: IAutoMovieMotionHumanMeeting.IClasped = AutoMovieMotionHumanMeeting.clasp({
      side: "right",
      point,
      amplitude: 0.025,
      hands: [b, a],
      close: true,
      fixedAttitude: true,
    });
    // The canonical right hand's fingers point along its local -X axis.
    const fingers: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      fixed.wrist.rotation,
      { x: -1, y: 0, z: 0 },
    );
    assert.ok(vclose(fingers, b.fingers, 1e-9), "the closed fingers fit the wrist used by playback");
  });
});

/**
 * Preserve a closed contact graph when adapting three performers' key pose.
 *
 * Scenarios:
 *
 * 1. Replace the middle reference body with a different body. Match its
 *    spine length and keep all three joint offsets in a rotated meeting.
 * 2. Refuse a contact on a role outside the cast on its endpoint's role axis.
 * 3. Refuse a contact that joins a performer to itself on the edge's axis.
 * 4. Hold two hips at fixed places and form new offsets in the three-role
 *    contact cycle without moving the anchored joints off those places.
 * 5. Refuse more than one anchor for the same joint.
 */
describe("meeting group mesh", () => {
  test("Preserve a closed contact graph when adapting three performers' key pose", () => {
    const reference: IAutoMovieMotionHumanBody = motionHumanBody("f-average");
    const target: IAutoMovieMotionHumanBody = motionHumanBody("m-average");
    const roles: IAutoMovieMotionHumanMeeting.IGroupMesh["roles"] = [
      "lead",
      "middle",
      "outside",
    ];
    const hip: number = AutoMovieEngineBoneIndex.hips;
    const spine: number = AutoMovieEngineBoneIndex.spine;
    const filmTolerance: number = 1e-3;
    const drawKey = reference.poseResolution.prepareBones(["hips", "spine"]);
    const pose: IAutoMovieMotionHumanMeeting.IGroupMesh["pose"] = {
      lead: refAt({ x: -0.61, y: 0, z: -0.42 }),
      middle: refAt({ x: 0.52, y: 0.03, z: -0.35 }),
      outside: refAt({ x: 0.06, y: 0.01, z: 0.65 }),
    };
    const contacts: readonly IAutoMovieMotionHumanMeeting.IGroupMeshContact[] = [
      { a: { role: "lead", bone: "hips" }, b: { role: "middle", bone: "hips" } },
      {
        a: { role: "middle", bone: "hips" },
        b: { role: "outside", bone: "hips" },
      },
      { a: { role: "outside", bone: "hips" }, b: { role: "lead", bone: "hips" } },
    ];
    const input: IAutoMovieMotionHumanMeeting.IGroupMesh = {
      type: "group",
      meeting: {
        kind: "hold",
        frame: { origin: { x: 2, y: 0, z: 1 }, yaw: 90 },
        contacts: {},
        instants: { ready: 0, stroke: 0, relax: 0 },
        roles: roles.map((role) => ({ name: role, subject: role })),
        solid: true,
      },
      roles,
      pose,
      contacts,
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      reference,
      {},
      {
        subject: "lead",
        partners: [
          {
            subject: "middle",
            body: target,
            plan: syntheticHumanPlan({ duration: 1 }),
          },
          {
            subject: "outside",
            body: reference,
            plan: syntheticHumanPlan({ duration: 1 }),
          },
        ],
      },
    );
    const result: IAutoMovieMotionHumanMeeting.IMeshed =
      requireMotionValue(AutoMovieMotionHumanMeeting.mesh(context, input));
    const expectedLength: number = AutoMovieEngineVector3.distance(
      target.rest[hip]!,
      target.rest[spine]!,
    );
    assert.ok(nclose(
        AutoMovieEngineVector3.distance(
          result.roles.middle!.joints[hip]!,
          result.roles.middle!.joints[spine]!,
        ),
        expectedLength,
        filmTolerance,
      ) &&
        !nclose(
          AutoMovieEngineVector3.distance(
            reference.rest[hip]!,
            reference.rest[spine]!,
          ),
          expectedLength,
          filmTolerance,
        ), "the middle spine length changes to the target body's rest length");
    for (const { a, b } of contacts) {
      const expected: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        pose[a.role]!.bones[hip]!.worldPosition,
        pose[b.role]!.bones[hip]!.worldPosition,
      );
      assert.ok(vclose(
          AutoMovieEngineVector3.subtract(
            result.roles[a.role]!.joints[hip]!,
            result.roles[b.role]!.joints[hip]!,
          ),
          { x: expected.z, y: expected.y, z: -expected.x },
          filmTolerance,
        ), `${a.role} and ${b.role} keep their key offset under the 90 degree turn`);
    }
    assertRefusal("absent", "contacts[0].b.role");
    assertRefusal("lead", "contacts[0]");

    const placed: Readonly<Record<string, IAutoMovieVector3>> = {
      lead: pose.lead!.bones[hip]!.worldPosition,
      middle: AutoMovieEngineVector3.add(pose.middle!.bones[hip]!.worldPosition, {
        x: 0.035,
        y: 0,
        z: 0,
      }),
      outside: AutoMovieEngineVector3.add(
        pose.outside!.bones[hip]!.worldPosition,
        {
          x: 0,
          y: 0,
          z: -0.02,
        },
      ),
    };
    const anchors: readonly IAutoMovieMotionHumanMeeting.IGroupMeshAnchor[] = [
      { role: "lead", bone: "hips", point: placed.lead! },
      { role: "middle", bone: "hips", point: placed.middle! },
    ];
    const fitted: IAutoMovieMotionHumanMeeting.IMeshed =
      requireMotionValue(AutoMovieMotionHumanMeeting.mesh(context, {
        ...input,
        anchors,
        contacts: contacts.map(({ a, b }) => ({
          a,
          b,
          offset: AutoMovieEngineVector3.subtract(
            placed[a.role]!,
            placed[b.role]!,
          ),
        })),
      }));
    for (const role of roles) {
      const expected: IAutoMovieVector3 = placed[role]!;
      assert.ok(vclose(
          fitted.roles[role]!.joints[hip]!,
          { x: 2 + expected.z, y: expected.y, z: 1 - expected.x },
          2 * filmTolerance,
        ), `${role} reaches its place in the new contact cycle`);
    }
    assertParameter("anchors[1]", () =>
      AutoMovieMotionHumanMeeting.mesh(context, {
        ...input,
        anchors: [anchors[0]!, anchors[0]!],
      }),
    );

    function refAt(at: IAutoMovieVector3): IAutoMovieMotionHumanMeeting.IMeshKey {
      return {
        body: reference,
        bones: drawKey.map({
          skeleton: reference.skeleton.id,
          root: {
            translation: at,
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          joints: [],
        }),
      };
    }

    function assertRefusal(role: string, axis: string): void {
      assertParameter(axis, () =>
        AutoMovieMotionHumanMeeting.mesh(context, {
          ...input,
          contacts: [{ a: contacts[0]!.a, b: { role, bone: "hips" } }],
        }),
      );
    }

    function assertParameter(axis: string, run: () => ReturnType<typeof AutoMovieMotionHumanMeeting.mesh>): void {
      const failure: IAutoMovieMotionError = readMotionFinding(run());
      assert.ok(failure.kind === "parameter" &&
          failure.axis === axis, `refuse malformed geometry on ${axis}`);
    }
  });
});

/**
 * `AutoMovieMotionHumanMeeting.KINDS` entries evaluated by `share`: one contact
 * both performers read, placed by the entry-independent rule, whichever plans
 * first.
 *
 * Two bodies (m-average at the origin facing +Z, f-small facing it across a
 * floor gap) stand at rest:
 *
 * 1. Handshake, 0.9 m apart: the contact both performers read is one point, the
 *    same from either performer's plan and with the roles swapped, at the mean
 *    of the two waist heights, where both arms reach the same share of their
 *    reach to the palm's middle (upper arm, forearm and half the hand) about
 *    the acting shoulders. The right palms face across the line between the
 *    shoulders, each toward its body's left, opposed. Both read the same
 *    instants.
 * 2. A given hold of 2 s parts the hands exactly 2 s after the contact.
 * 3. Low five, 0.6 m apart (hip-height palms reach less far than waist-height
 *    ones): the initiator's palm faces up and the responder's down, at the
 *    mean of the two hip heights.
 * 4. Hand kiss, 1 m apart: the contact lies at the presenter's chest height,
 *    on the sphere about the kisser's hips through its mouth at rest (the bow
 *    keeps that distance).
 * 5. Refusals: a handshake 3 m apart is refused with `reach` on `roles`, the
 *    feasible gap at most the two floor radii of the arms' reach at the band;
 *    a role the entry does not declare with `parameter` on `roles[0].name`.
 *
 * 6. Back-to-back roles share a vertical plane at their own upper-back heights.
 *
 * Points compare within 1e-9 m, the round-off of the closed-form solve; the
 * two performers' reads compare exactly, since they resolve one meeting from
 * the same inputs.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the shared point, the equal share, the band heights, the facings, the bow sphere, the hold and each refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public owner's `share` for each role on stored bodies, with the meeting resolved by the performance's meeting over both roles.
 * @evidence contracts/development/testing.md#independent-expectations The heights are each body's measured waist, hip and chest heights above its standing root; the shares are each contact's distance from its role's shoulder over upper arm, forearm and half the hand; the palms' facing is the horizontal perpendicular of the line between the shoulders; the bow sphere's radius is the hips-to-mouth distance at rest; the feasible gap is the sum of `sqrt(R^2 - dy^2)` over both arms.
 */
describe("meeting kinds", () => {
  /*
   * Both performers' reads of one meeting and their roles.
   */
  interface IReads {
    /*
     * The first (tall) performer's read.
     */
    a: IAutoMovieMotionHumanMeeting.IShared;

    /*
     * The second (small) performer's read.
     */
    b: IAutoMovieMotionHumanMeeting.IShared;

    /*
     * The first performer's role.
     */
    first: IAutoMovieMotionMeetingRole;

    /*
     * The second performer's role.
     */
    second: IAutoMovieMotionMeetingRole;
  }


  test("`AutoMovieMotionHumanMeeting.KINDS` entries evaluated by `share`: one contact both performers read, placed by the entry-independent rule, whichever plans first", async () => {
    const tall: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const small: IAutoMovieMotionHumanBody = await humanFixtureBody("f-small");

    // A performer standing at rest at a floor point, as a meeting reads it.
    function role(
      name: string,
      subject: string,
      body: IAutoMovieMotionHumanBody,
      z: number,
      yaw: number,
    ): IAutoMovieMotionMeetingRole {
      const posture: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
        { x: 0, y: 0, z },
        yaw,
      );
      return {
        name,
        subject,
        body,
        posture,
        bones: body.poseResolution.resolveMap(
          AutoMovieMotionHumanPosture.prepareDisplay(body)(posture),
        ),
      };
    }
    // Both performers' reads of one meeting, the tall one first.
    function prepareReads(
      kind: IAutoMovieMotionHumanMeeting.IShareOrdinary["kind"],
      names: readonly [string, string],
      gap: number,
      hold?: number,
      side: AutoMovieHumanSide = "right",
      responderFirst: boolean = false,
    ): IAutoMovieResult<IReads, IAutoMovieMotionError, null> {
      const yaw: number = kind === "backToBack" ? 180 : 0;
      const ra: IAutoMovieMotionMeetingRole = role(names[0], "a", tall, 0, yaw);
      const rb: IAutoMovieMotionMeetingRole = role(
        names[1],
        "b",
        small,
        gap,
        180 - yaw,
      );
      const props: IAutoMovieMotionHumanMeeting.IShare = {
        kind,
        roles: [
          { name: names[0], subject: "a", side },
          { name: names[1], subject: "b", side },
        ],
        ...(hold === undefined ? {} : { hold }),
      };
      let meeting: IAutoMovieMotionMeeting.IResult | undefined;
      let preparations: number = 0;
      function context(
        body: IAutoMovieMotionHumanBody,
        subject: string,
        z: number,
        yaw: number,
      ): IAutoMovieMotionHumanActionContext<object> {
        return motionActionContext(
          body,
          {},
          {
            subject,
            at: { x: 0, y: 0, z },
            yaw,
            meeting: (k: IAutoMovieMotionMeetingKind): IAutoMovieMotionMeeting.IResult => {
              if (meeting === undefined) {
                ++preparations;
                meeting = prepareMotionMeeting(k)(
                  responderFirst ? [rb, ra] : [ra, rb],
                  { start: 0 },
                );
              }
              return meeting;
            },
          },
        );
      }
      type Share = ReturnType<typeof AutoMovieMotionHumanMeeting.share>;
      function a(): Share {
        return AutoMovieMotionHumanMeeting.share(context(tall, "a", 0, yaw), props);
      }
      function b(): Share {
        return AutoMovieMotionHumanMeeting.share(context(small, "b", gap, 180 - yaw), props);
      }
      const first: Share = responderFirst ? b() : a();
      if (!first.success) return first;
      const second: Share = responderFirst ? a() : b();
      if (!second.success) return second;
      assert.equal(preparations, 1, "one preparation supplies both reads");
      return { success: true, value: {
        a: responderFirst ? second.value : first.value,
        b: responderFirst ? first.value : second.value,
        first: ra, second: rb,
      } };
    }
    function reads(...args: Parameters<typeof prepareReads>): IReads {
      return requireMotionValue(prepareReads(...args));
    }
    function shoulder(r: IAutoMovieMotionMeetingRole): IAutoMovieVector3 {
      return r.bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    }
    function handshakeReach(r: IAutoMovieMotionMeetingRole): number {
      // Leave 25 mm for the handshake pump.
      return (
        r.body.measure.upperArm +
        r.body.measure.forearm +
        r.body.measure.hand / 2 -
        0.025
      );
    }
    function up(
      shared: IAutoMovieMotionHumanMeeting.IShared,
      name: string,
    ): IAutoMovieVector3 {
      return AutoMovieEngineQuaternion.rotateVector(
        shared.frames[name]!.rotation,
        { x: 0, y: 1, z: 0 },
      );
    }

    // 1. Handshake.
    const shake: IReads = reads("handshake", ["initiator", "responder"], 0.9);
    const swapped: IReads = reads("handshake", ["responder", "initiator"], 0.9);
    const point: IAutoMovieVector3 = shake.a.frames.initiator!.position;
    const shares: readonly [number, number] = [
      AutoMovieEngineVector3.distance(point, shoulder(shake.first)) /
        handshakeReach(shake.first),
      AutoMovieEngineVector3.distance(point, shoulder(shake.second)) /
        handshakeReach(shake.second),
    ];
    assert.ok(vclose(shake.a.frames.responder!.position, point, 0) &&
        vclose(shake.b.frames.initiator!.position, point, 0), "both roles and both performers read one contact");
    assert.ok(vclose(swapped.a.frames.responder!.position, point, 1e-9), `swapping the roles keeps the contact (${JSON.stringify(swapped.a.frames.responder!.position)} vs ${JSON.stringify(point)})`);
    assert.ok(nclose(
        point.y,
        (shake.first.posture.root.y +
          tall.measure.waistHeight +
          shake.second.posture.root.y +
          small.measure.waistHeight) /
          2,
        1e-9,
      ) &&
        nclose(shares[0], shares[1], 1e-9) &&
        shares[0] < 1, `the contact sits at the mean waist height at equal shares (y ${point.y}, shares ${shares[0]}, ${shares[1]})`);
    const across: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
      x: shoulder(shake.second).x - shoulder(shake.first).x,
      y: 0,
      z: shoulder(shake.second).z - shoulder(shake.first).z,
    });
    const left: IAutoMovieVector3 = { x: across.z, y: 0, z: -across.x };
    assert.ok(vclose(up(shake.a, "initiator"), left, 1e-9) &&
        vclose(
          up(shake.a, "responder"),
          AutoMovieEngineVector3.scale(left, -1),
          1e-9,
        ), "the right palms face across the line between the shoulders, opposed");
    assert.deepEqual(shake.b.meeting.instants, shake.a.meeting.instants, "either performer reads the same instants");
    const reversed: IReads = reads(
      "handshake",
      ["initiator", "responder"],
      0.9,
      undefined,
      "right",
      true,
    );
    const leftShake: IReads = reads(
      "handshake",
      ["initiator", "responder"],
      0.9,
      undefined,
      "left",
      true,
    );
    for (const { a, b } of [shake, reversed, leftShake]) {
      assert.ok(a.turns !== undefined && a.turns === b.turns && a.turns === a.meeting.turns, "both roles read the same fitted turns from the shared meeting");
    }
    for (const name of ["initiator", "responder"]) {
      const angle: number = shake.a.turns![name]!;
      const normal: IAutoMovieVector3 = up(shake.a, name);
      const shown: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        shake.a.frames[name]!.rotation,
        { x: 0, y: 0, z: 1 },
      );
      const expected: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.prepareAxisAngle(normal)(angle),
        name === "initiator" ? across : AutoMovieEngineVector3.scale(across, -1),
      );
      assert.ok(nclose(angle, reversed.b.turns![name]!, 1e-9) &&
          Math.abs(leftShake.a.turns![name]!) <= 45 &&
          vclose(shown, expected, 1e-9), `${name} reads the fitted palm roll in its contact frame`);
    }

    // 2. A given hold.
    const held: IReads = reads("handshake", ["initiator", "responder"], 0.9, 2);
    assert.ok(nclose(
        held.a.meeting.instants.relax - held.a.meeting.instants.stroke,
        2,
        1e-12,
      ), "a 2 s hold parts the hands 2 s after the contact");

    // 3. Low five.
    const low: IReads = reads("lowFive", ["initiator", "responder"], 0.6);
    assert.ok(low.a.turns === undefined, "a low five has no fitted turns");
    assert.ok(vclose(up(low.a, "initiator"), { x: 0, y: 1, z: 0 }, 1e-9) &&
        vclose(up(low.a, "responder"), { x: 0, y: -1, z: 0 }, 1e-9) &&
        nclose(
          low.a.frames.initiator!.position.y,
          (low.first.posture.root.y +
            tall.measure.hipHeight +
            low.second.posture.root.y +
            small.measure.hipHeight) /
            2,
          1e-9,
        ), "a low five meets palm up under palm down at the mean hip height");

    // 4. Hand kiss: the tall kisser bows to the small presenter's hand.
    const kiss: IReads = reads("kissHand", ["kisser", "presenter"], 1);
    const hips: IAutoMovieVector3 = kiss.first.bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const mouth: IAutoMovieMotionHumanBody["surfaces"]["regions"]["mouth"] =
      tall.surfaces.regions.mouth;
    const lips: IAutoMovieVector3 =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(mouth)(
        kiss.first.bones[AutoMovieEngineBoneIndex[mouth.bone]]!,
      );
    const kissed: IAutoMovieVector3 = kiss.a.frames.kisser!.position;
    assert.ok(nclose(
        kissed.y,
        kiss.second.posture.root.y + small.measure.chestHeight,
        1e-9,
      ) &&
        nclose(
          AutoMovieEngineVector3.distance(kissed, hips),
          AutoMovieEngineVector3.distance(lips, hips),
          1e-9,
        ), "the kiss lies at the presenter's chest height on the kisser's bow sphere");

    const backs: IReads = reads("backToBack", ["first", "second"], 0.45);
    function upperBack(member: IAutoMovieMotionMeetingRole): IAutoMovieVector3 {
      const region = member.body.surfaces.regions.upperBack;
      return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
        region,
      )(member.bones[AutoMovieEngineBoneIndex[region.bone]]!);
    }
    const first: IAutoMovieVector3 = upperBack(backs.first);
    const second: IAutoMovieVector3 = upperBack(backs.second);
    const firstContact: IAutoMovieVector3 = backs.a.frames.first!.position;
    const secondContact: IAutoMovieVector3 = backs.b.frames.second!.position;
    assert.ok(nclose(firstContact.z, (first.z + second.z) / 2, 1e-9) &&
        nclose(firstContact.z, secondContact.z, 1e-9) &&
        nclose(firstContact.y, first.y, 1e-9) &&
        nclose(secondContact.y, second.y, 1e-9), "the backs share the midpoint plane at their respective heights");

    // 5. Refusals.
    const apart: readonly IAutoMovieMotionMeetingRole[] = [
      role("initiator", "a", tall, 0, 0),
      role("responder", "b", small, 3, 180),
    ];
    const band: number =
      (apart[0]!.posture.root.y +
        tall.measure.waistHeight +
        apart[1]!.posture.root.y +
        small.measure.waistHeight) /
      2;
    const widest: number = apart.reduce(
      (sum: number, r: IAutoMovieMotionMeetingRole): number =>
        sum + Math.sqrt(handshakeReach(r) ** 2 - (band - shoulder(r).y) ** 2),
      0,
    );
    const far: IAutoMovieMotionError = readMotionFinding(
      prepareReads("handshake", ["initiator", "responder"], 3),
    );
    assert.ok(far?.kind === "reach" &&
        far.axis === "roles" &&
        far.feasible?.kind === "range" &&
        far.feasible.maximum !== null &&
        nclose(far.feasible.maximum, widest, 1e-9), `a handshake 3 m apart is refused with reach on roles, within ${widest.toFixed(3)} m`);
    const unnamed: IAutoMovieMotionError = readMotionFinding(
      prepareReads("handshake", ["giver", "responder"], 0.9),
    );
    assert.ok(unnamed?.kind === "parameter" && unnamed.axis === "roles[0].name", "a role the entry does not declare is refused with parameter");
  });
});

/**
 * A linked hand follows the partner's current region over an independent
 * walking base.
 *
 * Scenarios:
 *
 * 1. Palm and hand-back bears track a moving palm during an explicit hold,
 *    leave the walking root alone, and release the arm at the named second.
 * 2. A grip rides its rigid socket, closes the fingers and stays active
 *    through the last sample when no release is named.
 * 3. A missing or self partner, reversed window, repeated hand, occupied
 *    hand, bad region, unreachable boundary, phase key or footfall, forearm
 *    effector, spring request and follower role report the blocking axis.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the walking hold, release and reach refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Plans the walking and linked parts through the public commands, then compares displayed frames through the hold.
 * @evidence contracts/development/testing.md#independent-expectations The partner follows an independently posed mark relative to the travel root. The wrist bound follows from the cosine rule at 30 degrees of elbow flexion.
 */
describe("meeting link", () => {
  test("A linked hand follows the partner's current region over an independent walking base", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext =
      motionActionContext(body, {});
    const posture: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      joints: { ...standing.entry.posture.joints, rightLowerArm: [65, 0, 0] },
    };
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { posture, offset: 3 },
    );
    const target: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: {
        position: { x: 0, y: 0, z: 1.5 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    };
    const route: IAutoMovieMotionHumanBase.IRouted =
      requireMotionValue(AutoMovieMotionHumanBase.route(entry, { target }));
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "joined" | "midway" | "apart"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(entry, {
      phases: [
        { name: "wait", length: 0.2, fixed: true },
        { name: "joined", length: route.duration / 2, fixed: true },
        { name: "midway", length: route.duration / 2, fixed: true },
        { name: "apart", length: 0.4, fixed: true },
      ],
    }));
    const open: number = phases.time("joined");
    const close: number = phases.time("apart");
    const middle: number = (open + close) / 2;
    const base: IAutoMovieMotionHumanPreparedPart =
      AutoMovieMotionHumanBase.entered(entry, { phases });
    const steps: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanStep.toward(
      entry,
      { phases, target, start: "joined", end: "apart" },
    ));
    const footfall: number = steps.events.find(
      ({ name, time }): boolean =>
        name.includes("HeelStrike") &&
        time > open &&
        time < close &&
        Math.abs(time - middle) > 1e-6,
    )!.time;
    const footfallRadius: number =
      Math.min(footfall - open, close - footfall, Math.abs(footfall - middle)) / 2;
    const walk: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      entry,
      { phases, base, parts: [steps] },
    ));
    const walkRead: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, walk);
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const bones: ReturnType<typeof body.poseResolution.prepareBones> =
      body.poseResolution.prepareBones(["rightUpperArm", "rightHand"]);
    const palm: IAutoMovieVector3 = body.surfaces.regions.palmRight.point;
    const grip: IAutoMovieVector3 = body.surfaces.sockets.gripRight.point;
    const upper: number = AutoMovieEngineBoneIndex.rightUpperArm;
    const wrist: number = AutoMovieEngineBoneIndex.rightHand;
    const preparedEntry: IAutoMovieResolvedBones = bones.map(display(posture));
    const shoulder: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      preparedEntry[upper]!.worldPosition,
      posture.root,
    );
    const palmMark: IAutoMovieVector3 = AutoMovieEngineVector3.add(shoulder, {
      x: -0.09,
      y: -0.3,
      z: 0.18,
    });
    const partnerPose: IAutoMovieMotionHumanPosture = { ...posture, yaw: 180 };
    const partnerPalm: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      shown(partnerPose, palm),
      partnerPose.root,
    );
    const { upperArm, forearm } = body.measure;
    const maximumWrist: number = Math.sqrt(
      upperArm ** 2 + forearm ** 2 + 2 * upperArm * forearm * Math.cos(Math.PI / 6),
    );

    function walking(t: number): IAutoMovieMotionHumanPosture {
      return walkRead(t, [], undefined, entry.entry.posture);
    }

    function shown(at: IAutoMovieMotionHumanPosture, local: IAutoMovieVector3): IAutoMovieVector3 {
      return AutoMovieEngineRigidTransform.preparePoint(
        AutoMovieEngineRigidTransform.bone(
          bones.map(display(at))[AutoMovieEngineBoneIndex.rightHand]!,
        ),
      )(local);
    }

    function linked(
      surface: "palm" | "handBack" | "grip",
      far?: "end" | "middle" | "footfall",
    ) {
      const kind: "bear" | "grip" = surface === "grip" ? "grip" : "bear";
      const local: IAutoMovieVector3 =
        surface === "palm"
          ? palm
          : surface === "handBack"
            ? body.surfaces.regions.handBackRight.point
            : grip;
      const partner: motionActionContext.IPartner = {
        subject: "partner",
        body,
        plan: {
          end: entry.offset + phases.end,
          events: [],
          contacts: [],
          posture(film: number): IAutoMovieMotionHumanPosture {
            const t: number = Math.min(phases.end, Math.max(0, film - entry.offset));
            const at: IAutoMovieMotionHumanPosture = walking(t);
            const ratio: number = Math.min(1, Math.max(0, (t - open) / (close - open)));
            const tail: number = kind === "grip"
              ? 0.012 * Math.max(0, (t - close) / (phases.end - close))
              : 0;
            const wave: number = Math.sin(Math.PI * ratio);
            const spike: number =
              far === "footfall"
                ? Math.max(0, 1 - Math.abs(t - footfall) / footfallRadius)
                : far === "end"
                  ? ratio
                  : far === "middle"
                    ? wave
                    : 0;
            const deflect: number = 0.015 * wave + tail + 3 * spike;
            const site: IAutoMovieVector3 = AutoMovieEngineVector3.add(
              at.root, { ...palmMark, x: palmMark.x + deflect },
            );
            return {
              ...partnerPose,
              root: AutoMovieEngineVector3.subtract(site, partnerPalm),
            };
          },
        },
      };
      const context: IAutoMovieMotionHumanActionContext =
        AutoMovieMotionHumanAuthoring.over(
          motionActionContext(
            body,
            {},
            {
              posture,
              offset: entry.offset,
              partners: [partner],
            },
          ),
          [base, steps],
        );
      const props: IAutoMovieMotionHumanMeeting.ILink<
        "wait" | "joined" | "midway" | "apart" | "start" | "end"
      > = {
        phases,
        partner: partner.subject,
        holds: [
          {
            effector: surface === "palm"
              ? { type: "hand", side: "right" }
              : { type: "hand", side: "right", surface },
            on: { type: "site", site: "palmRight" },
            kind,
          },
        ],
        role: "lead",
        start: "joined",
        ...(kind === "bear" ? { end: "apart" } : {}),
      };
      return { context, props, partner, local };
    }

    const bear = linked("palm");
    const grasp = linked("grip");
    for (const { context, props, partner, local } of [
      bear,
      linked("handBack"),
      grasp,
    ]) {
      const hold: IAutoMovieMotionHumanMeeting.ILinkHold = props.holds[0]!;
      const linked: ReturnType<typeof AutoMovieMotionHumanMeeting.link> =
        AutoMovieMotionHumanMeeting.link(context, props);
      assert.ok(linked.success);
      const part: IAutoMovieMotionHumanPreparedPart = linked.value;
      const motion: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base,
          parts: [steps, part],
        }));
      const sample: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const inputs = motion.inputs.map(({ target }) =>
        AutoMovieMotionHumanFrame.prepareSample(context, { target }),
      );
      function read(t: number): IAutoMovieMotionHumanPosture {
        return sample(
          t,
          inputs.map((frame: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample =>
            requireMotionValue(frame(t))),
          undefined,
          entry.entry.posture,
        );
      }
      const last: number = hold.kind === "bear" ? close : phases.end;
      const row = part.contacts[0];
      assert.ok(part.contacts.length === 1 && row?.kind === hold.kind &&
          row.part === "rightHand" &&
          row.support.kind === "person" && row.support.subject === partner.subject &&
          row.support.region === "palmRight" &&
          nclose(row.start, open / phases.end, 1e-12) &&
          nclose(row.end, last / phases.end, 1e-12), `${hold.kind} records its window and receiving region`);
      const samples: number[] = Array.from(
        { length: 16 },
        (_, index: number): number => open + ((last - open) * index) / 16,
      );
      for (const t of [middle, ...samples, middle]) {
        const at: IAutoMovieMotionHumanPosture = read(t);
        const site: IAutoMovieVector3 = shown(
          partner.plan.posture(entry.offset + t),
          palm,
        );
        assert.ok(AutoMovieEngineVector3.distance(shown(at, local), site) <=
            AutoMovieEngineFilmTolerance.SITE, `${hold.kind} holds the displayed point at ${t} s`);
        const displayed: IAutoMovieResolvedBones = bones.map(display(at));
        assert.ok(AutoMovieEngineVector3.distance(
            displayed[upper]!.worldPosition, displayed[wrist]!.worldPosition,
          ) <= maximumWrist + AutoMovieEngineFilmTolerance.REFINEMENT, `${hold.kind} keeps the wrist inside the measured reach at ${t} s`);
        assert.ok(vclose(at.root, walking(t).root, 1e-12), `${hold.kind} does not redirect the walking root at ${t} s`);
      }
      assert.ok(Math.abs(walking(middle).root.z - walking(open).root.z) > 0.1 &&
          AutoMovieEngineVector3.distance(
            shown(walking(middle), local),
            shown(partner.plan.posture(entry.offset + middle), palm),
          ) > AutoMovieEngineFilmTolerance.SITE, "the base walks while the hold takes the arm");
      if (hold.kind === "bear")
        assert.ok(vclose(shown(read(close), local), shown(walking(close), local), 1e-12), "the explicit release returns the underlying hand");
      else {
        assert.ok((read(middle).joints.rightIndexProximal?.[0] ?? 0) >
            (walking(middle).joints.rightIndexProximal?.[0] ?? 0), "the grip's digits close during the hold");
        assert.ok(AutoMovieEngineVector3.distance(
            shown(read(phases.end), local),
            shown(partner.plan.posture(entry.offset + phases.end), palm),
          ) <= AutoMovieEngineFilmTolerance.SITE, "an omitted release keeps the grip on the final sample");
      }
    }

    const first: IAutoMovieMotionHumanMeeting.ILinkHold = bear.props.holds[0]!;
    const far = linked("palm", "end");
    const spike = linked("palm", "middle");
    const stride = linked("palm", "footfall");
    function refused(
      name: string,
      kind: IAutoMovieMotionError["kind"],
      axis: string,
      change: Partial<typeof bear.props>,
      context: IAutoMovieMotionHumanActionContext = bear.context,
    ): void {
      const result: ReturnType<typeof AutoMovieMotionHumanMeeting.link> =
        AutoMovieMotionHumanMeeting.link(context, { ...bear.props, ...change });
      assert.equal(result.success, false, name);
      assert.ok(result.errors.some((error): boolean => error.kind === kind && error.axis === axis), name);
    }
    refused("missing partner", "participant", "performer", { partner: "absent" });
    const corruptReader = new Error("broken placement reader");
    assert.throws(() => AutoMovieMotionHumanMeeting.link({
      ...bear.context,
      performer: () => { throw corruptReader; },
    }, bear.props), (error: unknown) => error === corruptReader);
    refused("self partner", "participant", "partner", {
      partner: bear.context.subject,
    });
    refused("reversed hold", "parameter", "end", {
      start: "apart",
      end: "joined",
    });
    refused("no holds", "parameter", "holds", { holds: [] });
    refused("duplicated hand", "parameter", "holds[1].effector", {
      holds: [first, first],
    });
    refused(
      "occupied hand",
      "affordance",
      "holds[0].effector",
      {},
      {
        ...bear.context,
        entry: { ...bear.context.entry, holds: { right: "cup" } },
      },
    );
    refused("missing region", "affordance", "holds[0].on.site", {
      holds: [{ ...first, on: { type: "site", site: "missing" } }],
    });
    refused(
      "receiving site belongs to the partner",
      "parameter",
      "holds[0].on.entity",
      {
        holds: [{ ...first, on: { ...first.on, entity: "someone else" } }],
      },
    );
    refused(
      "a wrist region carried by the forearm needs a segment constraint",
      "parameter",
      "holds[0].effector.surface",
      {
        holds: [
          {
            ...first,
            effector: { type: "hand", side: "right", surface: "wrist" },
          },
        ],
      },
    );
    refused("unreachable at release", "reach", "holds[0]", {}, far.context);
    refused(
      "unreachable at the interior key",
      "reach",
      "holds[0]",
      {},
      spike.context,
    );
    refused(
      "unreachable on a heel strike between phase keys",
      "reach",
      "holds[0]",
      {},
      stride.context,
    );
    refused(
      "forearm bearing needs an anchored stationary partner",
      "participant",
      "anchor",
      {
        holds: [{ ...first, effector: { type: "forearm", side: "right" } }],
      },
    );
    refused("following needs the leader's step schedule", "parameter", "role", {
      role: "follow",
    });
    refused("a spring needs a coupled gait", "parameter", "compliance", {
      compliance: { delay: 0.125, frequency: 2, damping: 1 },
    });
  });
});

/**
 * Keeps a staged sternum on a standing partner's upper back without load.
 *
 * Scenarios:
 * 1. Both displayed surfaces coincide with opposing normals while the soles stay planted.
 * 2. A separated site, another target region, or missing held base refuses the link.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the staged material regions, bearing window and refusal boundaries.
 * @evidence contracts/development/testing.md#behavioral-verification Reads both torso surfaces, their colliders and fixed feet through a placed public Meeting.
 * @evidence contracts/development/testing.md#independent-expectations Aligns the two published surface points in the authored pose, reads collider gap independently, and separates the test pair by twice the film site's tolerance.
 */
describe("meeting link chest", () => {
  test("Keeps a staged sternum on a standing partner's upper back without load", async () => {
    meetingLinkArmBearing.verifyBearing(
      await humanFixtureBody("m-average"),
      "chest",
    );
  });
});

/**
 * Retains the actual posterior surface of the elbow on another standing body.
 *
 * Scenarios:
 * 1. The opposed elbow sites and exterior colliders meet while the displayed joint angle and ground plants stay fixed.
 * 2. The limb keeps no load, and a missed site, a grip or an anchor ending inside the hold refuses.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the observed elbow surface and the bounded interval.
 * @evidence contracts/development/testing.md#behavioral-verification Reads placed limb motion, collider separation, support, and refusals from the public link.
 * @evidence contracts/development/testing.md#independent-expectations Positions the bodies from their published region frames, measures the elbow angle from three displayed joints, and reads collider separation independently from the prepared contact.
 */
describe("meeting link elbow", () => {
  test("Retains the actual posterior surface of the elbow on another standing body", async () => {
    meetingLinkArmBearing.verifyBearing(
      await humanFixtureBody("m-average"),
      "elbow",
    );
  });
});

/**
 * Retains a measured forearm contact on two displayed standing bodies.
 *
 * Scenarios:
 * 1. Opposed forearms coincide during a half-open bearing window and keep the feet planted.
 * 2. Separating the actors or naming an unsupported hold refuses preparation.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the material hold, film interval and refused cases.
 * @evidence contracts/development/testing.md#behavioral-verification Reads actual public Performance bones and the placed contact window.
 * @evidence contracts/development/testing.md#independent-expectations Places fixed body frames from the measured region points and offsets the separate case by twice the film site's tolerance.
 */
describe("meeting link forearm", () => {
  test("Retains a measured forearm contact on two displayed standing bodies", async () => {
    meetingLinkArmBearing.verifyBearing(
      await humanFixtureBody("m-average"),
      "forearm",
    );
  });
});

/**
 * Retains a sternum contact on two independently keyed minimum-jerk roots.
 *
 * Scenarios:
 * 1. The placed roots use separate action clocks and keep the displayed surfaces and shell in contact throughout the hold.
 * 2. A shorter stop-to-stop root curve meets the same opening and release positions but separates inside the hold and refuses the link.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the transported sites, independent clocks and endpoint-matched refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Places two fixed poses with the public root and Meeting commands and reads the material points, shell gap and timed zero-load contact from Performance.
 * @evidence contracts/development/testing.md#independent-expectations Uses the closed-form quintic 10u³ − 15u⁴ + 6u⁵ for travel and compares the unlinked control at both endpoints and an interior time.
 */
describe("meeting link minimum jerk chest", () => {
  test("Retains a sternum contact on two independently keyed minimum-jerk roots", async () => {
    meetingLinkArmBearing.verifyMovingBearing(
      await humanFixtureBody("m-average"),
      "chest",
      "minimumJerk",
    );
  });
});

/**
 * Retains no-load sternum bearing on the upper back during shared transport.
 *
 * Scenarios:
 * 1. The independently staged torsos keep their material contact over the exact film window.
 * 2. A substituted torso region, unequal or curved travel, and a cut or shifted window refuse the hold.
 * 3. Coincident sternum and back sites on the unstaged bodies refuse inter-body penetration.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the transported torso surfaces, exact contact window and refusal causes.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the public Performance's placed contact, bone frames and chest collider distances, and requires typed refusals from the placed link.
 * @evidence contracts/development/testing.md#independent-expectations Aligns the staged sternum and upper back using their published surface frames, reads their world displacement against the authored affine rate, and measures the shell gap independently of the contact.
 */
describe("meeting link moving chest", () => {
  test("Retains no-load sternum bearing on the upper back during shared transport", async () => {
    meetingLinkArmBearing.verifyMovingBearing(
      await humanFixtureBody("m-average"),
      "chest",
    );
  });
});

/**
 * Retains the posterior lower-arm surface during a shared world translation.
 *
 * Scenarios:
 * 1. The displayed elbows keep their opposed material witnesses and a zero-load contact over the half-open film window.
 * 2. A different affine velocity, a separated witness, and a substituted forearm site each refuse the hold.
 * 3. The opposite-side elbow placement meets at the sites but puts the bodies into collision and refuses the hold.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the transported elbow material, film interval and distinct refusal causes.
 * @evidence contracts/development/testing.md#behavioral-verification Reads displayed bones and timed contacts through the public Meeting and Performance operations.
 * @evidence contracts/development/testing.md#independent-expectations Places the canonical elbow sites using the published surface frames and compares their world displacement with the authored velocity. The off-velocity fixture has coincident opening positions. Signed distances measure the displayed material pair and identify the penetrating pair in the opposite-side fixture.
 */
describe("meeting link moving elbow", () => {
  test("Retains the posterior lower-arm surface during a shared world translation", async () => {
    meetingLinkArmBearing.verifyMovingBearing(
      await humanFixtureBody("m-average"),
      "elbow",
    );
  });
});

/**
 * Retains forearm bearing during the same straight world transport.
 *
 * Scenarios:
 * 1. Two independent clocks display opposed forearms and a zero-load contact over the exact film overlap.
 * 2. A bowed course returns to the same endpoints but refuses the hold.
 * 3. A short anchor, cut at opening, shifted interval, missing or replaced base, and separated surface each refuse.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the shared transport and the timed, geometric and displayed-base refusal cases.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the public Performance bones, material gaps and half-open contact window and asserts typed link refusals.
 * @evidence contracts/development/testing.md#independent-expectations Uses a world velocity over two independent clocks. The curved control's quadratic term vanishes on both film endpoints and differs at the midpoint. Material separation comes from placed segment shapes.
 */
describe("meeting link moving forearm", () => {
  test("Retains forearm bearing during the same straight world transport", async () => {
    meetingLinkArmBearing.verifyMovingBearing(
      await humanFixtureBody("m-average"),
      "forearm",
    );
  });
});

/**
 * Retains a sternum bearing contact across a shared interior stop.
 *
 * Scenarios:
 * 1. The half-open contact starts and ends inside different minimum-jerk cells on two film-aligned action clocks.
 * 2. The material sites and collider gap persist on either side of, and at, the shared interior stop.
 * 3. Different travel, a displaced stop time, a jump at the join, a changed attitude, a placed pose writer, or a cut refuses.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the cell boundaries, material observations and the conditions the certificate must reject.
 * @evidence contracts/development/testing.md#behavioral-verification Uses Pose.keys with an explicit interior stop and reads Meeting's contacts, bones and colliders from the placed Performance.
 * @evidence contracts/development/testing.md#independent-expectations Computes separate closed-form quintics on the two film intervals and measures a different unlinked path with coincident opening and closing sites but a gap at the interior stop.
 */
describe("meeting link multiple stops", () => {
  test("Retains a sternum bearing contact across a shared interior stop", async () => {
    meetingLinkArmBearing.verifyMovingBearing(
      await humanFixtureBody("m-average"),
      "chest",
      "multipleStops",
    );
  });
});

/**
 * Retains opposed sternum and upper-back surfaces during shared acceleration.
 *
 * Scenarios:
 * 1. Two independent clocks retain the placed no-load contact during one quadratic translation, even with a cut at release.
 * 2. Unequal acceleration with matching opening position and rate, or unequal travel that agrees at both endpoints, refuses the hold.
 * 3. A rate difference hidden by rounded rebasing, replacement of the admitted base, or a cut inside the window refuses.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the transported material sites, the exact interval and the rate and cut refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Reads simultaneous bones, region witnesses, shell distances and placed contact from the public Performance.
 * @evidence contracts/development/testing.md#independent-expectations Evaluates film-time displacement from the authored acceleration and measures the changed unlinked bodies at both endpoints and halfway between them.
 */
describe("meeting link quadratic chest", () => {
  test("Retains opposed sternum and upper-back surfaces during shared acceleration", async () => {
    meetingLinkArmBearing.verifyMovingBearing(
      await humanFixtureBody("m-average"),
      "chest",
      "quadratic",
    );
  });
});

/**
 * Pins paired hand holds to distinct sites read from one pose per key.
 *
 * Scenarios:
 *
 * 1. Preparing both holds samples the partner once at each authored key.
 * 2. Each displayed palm stays on its matching partner palm during seeks.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the shared reads and displayed contact.
 * @evidence contracts/development/testing.md#behavioral-verification Counts calls to the partner fixture through public link preparation and samples both world-space contacts.
 * @evidence contracts/development/testing.md#independent-expectations Phase boundaries specify the expected reads. The separately placed partner fixes the two world-space palm points.
 */
describe("meeting link two hands", () => {
  test("Pins paired hand holds to distinct sites read from one pose per key", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const open: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      joints: {
        ...standing.entry.posture.joints,
        leftLowerArm: [65, 0, 0],
        rightLowerArm: [65, 0, 0],
      },
    };
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const hands = body.poseResolution.prepareBones(["leftHand", "rightHand"]);
    function palm(
      posture: IAutoMovieMotionHumanPosture,
      side: AutoMovieHumanSide,
    ): IAutoMovieVector3 {
      const bone = hands.map(
        display(posture),
      )[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
      const region = body.surfaces.regions[side === "left"
        ? "palmLeft"
        : "palmRight"];
      return AutoMovieEngineRigidTransform.preparePoint(
        AutoMovieEngineRigidTransform.bone(bone),
      )(region.point);
    }
    function midpoint(posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 {
      return AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.add(palm(posture, "left"), palm(posture, "right")),
        0.5,
      );
    }
    const turned: IAutoMovieMotionHumanPosture = { ...open, yaw: open.yaw + 180 };
    const partner: IAutoMovieMotionHumanPosture = {
      ...turned,
      root: AutoMovieEngineVector3.add(
        turned.root,
        AutoMovieEngineVector3.subtract(midpoint(open), midpoint(turned)),
      ),
    };
    const reads: number[] = [];
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        offset: 2,
        posture: open,
        partners: [
          {
            subject: "partner",
            body,
            plan: {
              end: 4,
              events: [],
              contacts: [],
              posture(film: number): IAutoMovieMotionHumanPosture {
                reads.push(film);
                return partner;
              },
            },
          },
        ],
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "hold", length: 0.4, fixed: true },
        { name: "settle", length: 0.4, fixed: true },
      ],
    }));
    const linked: ReturnType<typeof AutoMovieMotionHumanMeeting.link> = AutoMovieMotionHumanMeeting.link(
      context,
      {
        role: "lead",
        partner: "partner",
        phases,
        start: "hold",
        holds: [
          {
            kind: "bear",
            effector: { type: "hand", side: "left" },
            on: { type: "site", site: "palmRight" },
          },
          {
            kind: "bear",
            effector: { type: "hand", side: "right" },
            on: { type: "site", site: "palmLeft" },
          },
        ],
      },
    );
    assert.ok(linked.success);
    const part: IAutoMovieMotionHumanPreparedPart = linked.value;
    const expectedReads: readonly number[] = [2, 2.4, 2.8];
    assert.ok(reads.length === expectedReads.length &&
      reads.every((value, index): boolean => nclose(value, expectedReads[index]!, 1e-9)), "both hands share each prepared partner pose");

    const base = AutoMovieMotionHumanBase.entered(context, { phases });
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [part],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const frames = motion.inputs.map(({ target }) =>
      AutoMovieMotionHumanFrame.prepareSample(context, { target }),
    );
    const left: IAutoMovieVector3 = palm(partner, "right");
    const right: IAutoMovieVector3 = palm(partner, "left");
    for (const t of [0.6, 0, 0.2, phases.end, 0.6]) {
      const shown: IAutoMovieMotionHumanPosture = read(
        t,
        frames.map((frame: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample =>
          requireMotionValue(frame(t))),
        undefined,
        context.entry.posture,
      );
      assert.ok(vclose(palm(shown, "left"), left, 1e-6) &&
        vclose(palm(shown, "right"), right, 1e-6), `both palms keep their own contact at ${t} s`);
    }
  });
});

/**
 * `AutoMovieMotionHumanMeeting.mesh` adapts a two-person key pose to the
 * meeting's performers: a performer of the reference body keeps the key pose,
 * carried by the meeting's frame; another body takes its own bone lengths while
 * the pose's contact keeps its key offset; every role reads one record; and
 * each documented fault is refused on its axis.
 *
 * The key pose stands an average man (`lead`) 0.35 m behind the meeting frame's
 * origin facing forward and an average woman (`follow`) 0.35 m ahead facing
 * back, the lead's right hand in contact with the follower's left.
 *
 * Scenarios:
 *
 * 1. With the reference bodies and the frame at (2, 0, 1) heading 90 degrees, each
 *    adapted joint is its key joint `(x, y, z)` at world `(2 + z, y, 1 - x)`,
 *    the hips do not shift, and each limb goal lies on its wrist or ankle, bent
 *    toward its elbow or knee.
 * 2. With the smallest woman leading and the largest man following, at the world
 *    origin heading 0, each bone between two key joints takes its target body's
 *    rest length and the lead's right hand stays at its key offset from the
 *    follower's left hand, both within 1 mm.
 * 3. The lead's law and the follower's law read the same record, and a second call
 *    returns it again exactly.
 * 4. Both roles one name, a role without a key pose, a contact on a joint the
 *    lead's or the follower's key pose lacks, and a meeting without the
 *    follower are each refused on their axis with one repair.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Defines key-pose adaptation by interaction mesh, frame placement, per-role records and refusal axes.
 * @evidence contracts/development/testing.md#behavioral-verification Adapts a standing two-person key pose to the reference bodies and to the sweep's extremes from each performer's context, and submits each faulty input.
 * @evidence contracts/development/testing.md#independent-expectations A 90 degree heading carries local (x, y, z) to (2 + z, y, 1 - x) about origin (2, 0, 1); target bone lengths come from each body's rest joints; the contact offset is the key pose's own.
 */
describe("meeting mesh", () => {
  /**
   * The joints the key pose records: the trunk, head and limbs, no digits or
   * face.
   */
  const KEY_BONES: ReadonlySet<AutoMovieHumanoidBone> = new Set([
    "hips",
    "spine",
    "chest",
    "upperChest",
    "neck",
    "head",
    "leftShoulder",
    "leftUpperArm",
    "leftLowerArm",
    "leftHand",
    "rightShoulder",
    "rightUpperArm",
    "rightLowerArm",
    "rightHand",
    "leftUpperLeg",
    "leftLowerLeg",
    "leftFoot",
    "leftToes",
    "rightUpperLeg",
    "rightLowerLeg",
    "rightFoot",
    "rightToes",
  ]);

  /** A bone of a body's skeleton. */
  type Bone = IAutoMovieMotionHumanBody["skeleton"]["bones"][number];

  /** The lead's right hand on the follower's left hand: the pose's one contact. */
  const CONTACTS: readonly IAutoMovieMotionHumanMeeting.IMeshContact[] = [
    { a: "rightHand", b: "leftHand" },
  ];

  /** Where an adapted bone length and a kept contact offset must land, metres. */
  const LENGTH: number = 1e-3;

  /** The rounding a frame carry and an unchanged solve may leave, metres. */
  const ROUNDING: number = 1e-6;

  /**
   * One role's key pose: its quiet stance at a point and heading of the meeting
   * frame, resolved on its reference body.
   */
  function key(
    body: IAutoMovieMotionHumanBody,
    at: IAutoMovieVector3,
    yaw: number,
  ): IAutoMovieMotionHumanMeeting.IMeshKey {
    const standing = prepareStandPosture(body)(at, yaw);
    const displayed = AutoMovieMotionHumanPosture.prepareDisplay(body)(standing);
    return {
      body,
      bones: body.poseResolution.prepareBones([...KEY_BONES]).map(displayed),
    };
  }

  /** A solid two-role meeting of `a` as `lead` and `b` as `follow`, at a frame. */
  function meeting(
    frame: IAutoMovieMotionHumanFrame,
    roles: IAutoMovieMotionMeeting["roles"] = [
      { name: "lead", subject: "a" },
      { name: "follow", subject: "b" },
    ],
  ): IAutoMovieMotionMeeting {
    return {
      kind: "hold",
      frame,
      contacts: {},
      instants: { ready: 0, stroke: 0, relax: 0 },
      roles,
      solid: true,
    };
  }

  /** The context of one performer, the other read as a partner. */
  function context(
    subject: "a" | "b",
    bodies: Readonly<Record<"a" | "b", IAutoMovieMotionHumanBody>>,
  ): IAutoMovieMotionHumanActionContext {
    const other: "a" | "b" = subject === "a" ? "b" : "a";
    return motionActionContext(
      bodies[subject],
      {},
      {
        subject,
        partners: [
          {
            subject: other,
            body: bodies[other],
            plan: syntheticHumanPlan({ duration: 1 }),
          },
        ],
      },
    );
  }

  /** Whether two records hold the same joints, shifts and limb goals exactly. */
  function same(
    x: IAutoMovieMotionHumanMeeting.IMeshed,
    y: IAutoMovieMotionHumanMeeting.IMeshed,
  ): boolean {
    return Object.keys(x.roles).every((role: string): boolean => {
      const p: IAutoMovieMotionHumanMeeting.IMeshRole = x.roles[role]!;
      const q: IAutoMovieMotionHumanMeeting.IMeshRole | undefined = y.roles[role];
      return (
        q !== undefined &&
        vclose(p.shift, q.shift, 0) &&
        [...KEY_BONES].every((bone: AutoMovieHumanoidBone): boolean => {
          const index: number = AutoMovieEngineBoneIndex[bone];
          const first: IAutoMovieVector3 | undefined = p.joints[index];
          const second: IAutoMovieVector3 | undefined = q.joints[index];
          return first === undefined
            ? second === undefined
            : second !== undefined && vclose(first, second, 0);
        }) &&
        JSON.stringify(p.limbs) === JSON.stringify(q.limbs)
      );
    });
  }

  test("`AutoMovieMotionHumanMeeting.mesh` adapts a two-person key pose to the meeting's performers: a performer of the reference body keeps the key pose, carried by the meeting's frame; another body takes its own bone lengths while the pose's contact keeps its key offset; every role reads one record; and each documented fault is refused on its axis", () => {
    const lead: IAutoMovieMotionHumanBody = motionHumanBody("m-average");
    const follow: IAutoMovieMotionHumanBody = motionHumanBody("f-average");
    const pose: Record<string, IAutoMovieMotionHumanMeeting.IMeshKey> = {
      lead: key(lead, { x: 0, y: 0, z: -0.35 }, 0),
      follow: key(follow, { x: 0, y: 0, z: 0.35 }, 180),
    };

    // 1. The reference bodies keep the key pose, carried by the frame.
    const turned: IAutoMovieMotionHumanMeeting.IMeshed =
      requireMotionValue(AutoMovieMotionHumanMeeting.mesh(context("a", { a: lead, b: follow }), {
        meeting: meeting({ origin: { x: 2, y: 0, z: 1 }, yaw: 90 }),
        roles: ["lead", "follow"],
        pose,
        contacts: CONTACTS,
      }));
    for (const role of ["lead", "follow"] as const) {
      const adapted: IAutoMovieMotionHumanMeeting.IMeshRole = turned.roles[role]!;
      assert.ok([...KEY_BONES].every((bone: AutoMovieHumanoidBone): boolean => {
          const index: number = AutoMovieEngineBoneIndex[bone];
          const keyBone: IAutoMovieResolvedBone | undefined = pose[role]!.bones[index];
          const position: IAutoMovieVector3 | undefined = adapted.joints[index];
          if (keyBone === undefined) return position === undefined;
          const local: IAutoMovieVector3 = keyBone.worldPosition;
          return (
            position !== undefined &&
            vclose(position, { x: 2 + local.z, y: local.y, z: 1 - local.x }, ROUNDING)
          );
        }) && vclose(adapted.shift, { x: 0, y: 0, z: 0 }, ROUNDING), `${role} keeps the key pose where the frame carries it`);
      assert.ok(vclose(
          adapted.limbs.rightArm!.point,
          adapted.joints[AutoMovieEngineBoneIndex.rightHand]!,
          0,
        ) &&
          vclose(
            adapted.limbs.rightArm!.bend,
            adapted.joints[AutoMovieEngineBoneIndex.rightLowerArm]!,
            0,
          ) &&
          vclose(
            adapted.limbs.leftLeg!.point,
            adapted.joints[AutoMovieEngineBoneIndex.leftFoot]!,
            0,
          ), `${role}'s limb goals lie on its adapted joints`);
    }

    // 2. Other bodies take their own bone lengths; the contact keeps its offset.
    const small: IAutoMovieMotionHumanBody = motionHumanBody("f-small");
    const large: IAutoMovieMotionHumanBody = motionHumanBody("m-large");
    const bodies: Readonly<Record<"a" | "b", IAutoMovieMotionHumanBody>> = {
      a: small,
      b: large,
    };
    const props: IAutoMovieMotionHumanMeeting.IMesh = {
      meeting: meeting({ origin: { x: 0, y: 0, z: 0 }, yaw: 0 }),
      roles: ["lead", "follow"],
      pose,
      contacts: CONTACTS,
    };
    const adapted: IAutoMovieMotionHumanMeeting.IMeshed =
      requireMotionValue(AutoMovieMotionHumanMeeting.mesh(context("a", bodies), props));
    for (const [role, body] of [
      ["lead", small],
      ["follow", large],
    ] as const) {
      const joints: IAutoMovieMotionHumanMeeting.IMeshRole["joints"] =
        adapted.roles[role]!.joints;
      assert.ok(body.skeleton.bones
          .filter(
            (bone: Bone): boolean =>
              bone.parent !== null &&
              KEY_BONES.has(bone.bone) &&
              KEY_BONES.has(bone.parent),
          )
          .every(
            (bone: Bone): boolean =>
              Math.abs(
                AutoMovieEngineVector3.distance(
                  joints[AutoMovieEngineBoneIndex[bone.bone]]!,
                  joints[AutoMovieEngineBoneIndex[bone.parent!]]!,
                ) -
                  AutoMovieEngineVector3.distance(
                    body.rest[AutoMovieEngineBoneIndex[bone.bone]]!,
                    body.rest[AutoMovieEngineBoneIndex[bone.parent!]]!,
                  ),
              ) <= LENGTH,
          ), `${role} takes its own bone lengths`);
    }
    assert.ok(vclose(
        AutoMovieEngineVector3.subtract(
          adapted.roles.lead!.joints[AutoMovieEngineBoneIndex.rightHand]!,
          adapted.roles.follow!.joints[AutoMovieEngineBoneIndex.leftHand]!,
        ),
        AutoMovieEngineVector3.subtract(
          pose.lead!.bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
          pose.follow!.bones[AutoMovieEngineBoneIndex.leftHand]!.worldPosition,
        ),
        LENGTH,
      ), "the contact keeps its key offset");

    // 3. Every role reads one record, again on every call.
    assert.ok(same(
        adapted,
        requireMotionValue(AutoMovieMotionHumanMeeting.mesh(context("b", bodies), props)),
      ), "the follower's law reads the lead's record");
    assert.ok(same(
        adapted,
        requireMotionValue(AutoMovieMotionHumanMeeting.mesh(context("a", bodies), props)),
      ), "a second call returns the same record");

    // 4. Refusals.
    const a: IAutoMovieMotionHumanActionContext = context("a", bodies);
    for (const [title, kind, axis, faulty] of [
      [
        "both roles one",
        "parameter",
        "roles",
        { ...props, roles: ["lead", "lead"] },
      ],
      [
        "a role without a key pose",
        "parameter",
        "pose.follow",
        { ...props, pose: { lead: pose.lead! } },
      ],
      [
        "a lead joint the key pose lacks",
        "parameter",
        "contacts[0].a",
        { ...props, contacts: [{ a: "jaw", b: "leftHand" }] },
      ],
      [
        "a follower joint the key pose lacks",
        "parameter",
        "contacts[0].b",
        { ...props, contacts: [{ a: "rightHand", b: "leftEye" }] },
      ],
      [
        "a meeting without the follower",
        "participant",
        "roles[1]",
        {
          ...props,
          meeting: meeting(props.meeting.frame, [{ name: "lead", subject: "a" }]),
        },
      ],
    ] as const) {
      const found: IAutoMovieMotionError = readMotionFinding(
        AutoMovieMotionHumanMeeting.mesh(
          a,
          faulty as IAutoMovieMotionHumanMeeting.IMesh,
        ),
      );
      assert.ok(found.kind === kind &&
          found.axis === axis &&
          found.fix.length > 0 &&
          found.fix.split(". ").length === 1, `${title} is refused on its axis`);
    }
  });
});

/**
 * Pins reciprocal linked walking for performers with different measured rigs.
 *
 * Scenarios:
 * 1. Both bodies keep their own ground paths and remain joined as their roots
 *    respond in proportion to the other body's mass.
 * 2. The follower, its native walk entrained to the leader's step times, uses
 *    the leader's ordered footfalls at the declared lag.
 * 3. A different opening foot refuses on the authored follower walk.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the independent gait geometry, retained palm contact and lagged schedule.
 * @evidence contracts/development/testing.md#behavioral-verification Reads both displayed bodies through public prepare and playback, including sole sockets at the start and midpoint of each checked rocker.
 * @evidence contracts/development/testing.md#independent-expectations The independent native walks establish ankle positions; the two measured masses and the critically damped step response fix the expected root displacements.
 */
describe("meeting mixed rig link", () => {
  function prepareMotion(context: IAutoMovieMotionHumanActionContext, motion: IAutoMovieMotionHumanPrepared): (time: number) => IAutoMovieMotionHumanPosture {
    const read = AutoMovieMotionHumanEvaluator.prepareRead(context.body, motion);
    const inputs = motion.inputs.map(({ target }) =>
      AutoMovieMotionHumanFrame.prepareSample(context, { target }),
    );
    return (time: number): IAutoMovieMotionHumanPosture =>
      read(
        time,
        inputs.map((sample: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample =>
          requireMotionValue(sample(time))),
        undefined,
        context.entry.posture,
      );
  }

  function palm(body: IAutoMovieMotionHumanBody, bones: IAutoMovieResolvedBones, side: AutoMovieHumanSide): IAutoMovieVector3 {
    const bone = bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
    const region = body.surfaces.regions[side === "left"
      ? "palmLeft"
      : "palmRight"];
    return AutoMovieEngineRigidTransform.preparePoint(AutoMovieEngineRigidTransform.bone(bone))(
      region.point,
    );
  }

  test("Pins reciprocal linked walking for performers with different measured rigs", async () => {
    const [leaderBody, followerBody] = await Promise.all([
      humanFixtureBody("m-average"),
      humanFixtureBody("f-small"),
    ]);
    const leader = motionActionContext(
      leaderBody,
      {},
      { subject: "leader", offset: 8 },
    );
    const leadingClock: IAutoMovieMotionHumanPhases<"start" | "end" | "settle" | "walk"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(leader, {
      phases: [
        { name: "settle", length: 0.5, fixed: true },
        { name: "walk", length: 3.5, fixed: true },
      ],
    }));
    const distance: number = 0.8;
    const speed: number = 1.05;
    const followingStride: number = (leaderBody.measure.hipHeight / followerBody.measure.hipHeight) ** 0.75;
    const leadingWalk = requireMotionValue(AutoMovieMotionHumanStep.locomote(leader, {
      phases: leadingClock,
      mode: "walk",
      speed,
      lead: "right",
      path: [{ x: 0, y: 0, z: distance }],
      armSwing: 0,
      start: "walk",
      end: "end",
    }));
    const raised: IAutoMovieMotionHumanPosture = {
      ...leader.entry.posture,
      joints: { leftLowerArm: [65, 0, 0] },
      limbs: {},
    };
    const leadingArm: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.keys(leader, {
      phases: leadingClock,
      channels: ["leftArm"],
      keys: [
        { time: "start", posture: raised },
        { time: "end", posture: raised },
      ],
    }));
    const plainLeader: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(leader, {
      phases: leadingClock,
      base: leadingWalk,
      parts: [leadingArm],
    }));
    const plainLeaderAt = prepareMotion(leader, plainLeader);
    const leadDisplay = motionActionContext.prepareDisplay(leaderBody);
    const followDisplay = motionActionContext.prepareDisplay(followerBody);
    const openingLeader = plainLeaderAt(leadingClock.time("walk"));
    const target = palm(leaderBody, leadDisplay(openingLeader).bones, "left");
    const restFollower = motionActionContext(followerBody, {});
    const shoulder = followDisplay(
      restFollower.entry.posture,
    ).bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const side: number = Math.sign(target.x - openingLeader.root.x);
    const mark = {
      x: target.x - shoulder.x + side * 0.09,
      y: 0,
      z: target.z - shoulder.z + 0.025,
    };
    const follower = motionActionContext(
      followerBody,
      {},
      { subject: "follower", offset: 8.25, at: mark },
    );
    const followingClock: IAutoMovieMotionHumanPhases<"start" | "end" | "settle" | "walk"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(follower, {
      phases: [
        { name: "settle", length: 0.25, fixed: true },
        { name: "walk", length: 3.5, fixed: true },
      ],
    }));
    // A shared speed and size-adjusted step scale give the two native walks the
    // same step count while their own measured stance and leg lengths differ;
    // the follower keeps the leader's step times, as a pair holding hands does.
    const gait = {
      phases: followingClock,
      mode: "walk",
      speed,
      stride: followingStride,
      path: [{ ...mark, z: mark.z + distance }],
      armSwing: 0,
      entrain: leadingWalk,
      start: "walk",
      end: "end",
    } as const;
    const followingWalk = requireMotionValue(AutoMovieMotionHumanStep.locomote(follower, {
      ...gait,
      lead: "right",
    }));
    const reaching: IAutoMovieMotionHumanPosture = {
      ...follower.entry.posture,
      joints: {
        ...follower.entry.posture.joints,
        rightUpperArm: [0, 25, 0],
        rightLowerArm: [45, 0, 0],
      },
    };
    const followingArm: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.keys(follower, {
      phases: followingClock,
      channels: ["rightArm"],
      keys: [
        { time: "start", posture: reaching },
        { time: "end", posture: reaching },
      ],
    }));
    const delay: number = 0.125;
    const preload: number = 0.008;
    const pairInput: IAutoMovieMotionHumanMeeting.ILinkPair<"start" | "settle" | "walk" | "end"> = {
      leader: {
        context: AutoMovieMotionHumanAuthoring.over(leader, [leadingArm]),
        phases: leadingClock,
        walk: leadingWalk,
      },
      follower: {
        context: AutoMovieMotionHumanAuthoring.over(follower, [followingArm]),
        phases: followingClock,
        start: "walk",
        end: "end",
        walk: followingWalk,
        holds: [
          {
            kind: "bear",
            effector: { type: "hand", side: "right" },
            on: { type: "site", site: "palmLeft" },
          },
        ],
      },
      compliance: { delay, frequency: 1, damping: 1 },
      restOffset: {
        x: follower.entry.posture.root.x - openingLeader.root.x + preload,
        y: 0,
        z: follower.entry.posture.root.z - openingLeader.root.z,
      },
    };
    const wrongFoot = requireMotionValue(AutoMovieMotionHumanStep.locomote(follower, {
      ...gait,
      lead: "left",
    }));
    const mismatch = AutoMovieMotionHumanMeeting.prepareLinkPair({
      ...pairInput,
      follower: { ...pairInput.follower, walk: wrongFoot },
    });
    assert.equal(mismatch.success, false);
    assert.equal(mismatch.value, null);
    assert.equal(mismatch.errors[0]?.kind, "parameter");
    assert.equal(mismatch.errors[0]?.axis, "follower.walk");

    const preparedPair = AutoMovieMotionHumanMeeting.prepareLinkPair(pairInput);
    assert.ok(preparedPair.success);
    const pair = preparedPair.value;
    const leaderPart: ReturnType<typeof AutoMovieMotionHumanMeeting.link> = AutoMovieMotionHumanMeeting.link(leader, { pair });
    assert.ok(leaderPart.success);
    const leaderMotion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(leader, {
      phases: leadingClock,
      base: leaderPart.value,
      parts: [],
    }));
    const leaderAt = prepareMotion(leader, leaderMotion);
    const placedFollower = motionActionContext(
      followerBody,
      {},
      {
        subject: follower.subject,
        offset: follower.offset,
        posture: follower.entry.posture,
        pose: follower.entry.pose,
        partners: [
          {
            subject: leader.subject,
            body: leaderBody,
            plan: {
              end: leader.offset + leaderMotion.end,
              events: [],
              contacts: [],
              posture: (film: number): IAutoMovieMotionHumanPosture =>
                leaderAt(film - leader.offset),
            },
          },
        ],
      },
    );
    const followerPart: ReturnType<typeof AutoMovieMotionHumanMeeting.link> = AutoMovieMotionHumanMeeting.link(placedFollower, { pair });
    assert.ok(followerPart.success);
    const followerMotion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(placedFollower, {
      phases: followingClock,
      base: followerPart.value,
      parts: [],
    }));
    const followerAt = prepareMotion(placedFollower, followerMotion);
    const plainFollower: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(follower, {
      phases: followingClock,
      base: followingWalk,
      parts: [],
    }));
    const plainFollowerAt = prepareMotion(follower, plainFollower);
    const leadingEvents = leaderMotion.events.filter(({ name }) =>
      /(?:ToeOff|HeelStrike)\d+$/.test(name),
    );
    const followingEvents = followerMotion.events.filter(({ name }) =>
      /(?:ToeOff|HeelStrike)\d+$/.test(name),
    );
    assert.ok(leadingEvents.length > 0);
    assert.equal(followingEvents.length, leadingEvents.length);
    leadingEvents.forEach(({ name, time }, i) => {
      const follow = followingEvents[i]!;
      assert.equal(follow.name, name);
      assert.ok(
        nclose(follow.time + follower.offset, time + leader.offset + delay, 1e-9),
      );
    });

    const mass: number = leaderBody.measure.mass + followerBody.measure.mass;
    const { SITE, SLIP, REFINEMENT } = AutoMovieEngineFilmTolerance;
    for (const t of [1.05, 0.25, 1.3, 0.65, 2.4, 0.65]) {
      const leadTime: number = t + follower.offset - leader.offset;
      const nominalLead = plainLeaderAt(leadTime);
      const actualLead = leaderAt(leadTime);
      const nominalFollow = plainFollowerAt(t - delay);
      const actualFollow = followerAt(t);
      const s: number = 2 * Math.PI * (t - followingClock.time("walk"));
      const move: number = preload * (1 - (1 + s) * Math.exp(-s));
      assert.ok(
        nclose(
          actualLead.root.x - nominalLead.root.x,
          -move * followerBody.measure.mass / mass,
          REFINEMENT,
        ),
        `leader spring at ${t} s`,
      );
      assert.ok(
        nclose(
          actualFollow.root.x - nominalFollow.root.x,
          move * leaderBody.measure.mass / mass,
          REFINEMENT,
        ),
        `follower spring at ${t} s`,
      );
      const a = leadDisplay(actualLead).bones;
      const b = followDisplay(actualFollow).bones;
      const nativeA = leadDisplay(nominalLead).bones;
      const nativeB = followDisplay(nominalFollow).bones;
      assert.ok(
        vclose(palm(leaderBody, a, "left"), palm(followerBody, b, "right"), SITE),
        `joined palms at ${t} s`,
      );
      for (const bone of [
        AutoMovieEngineBoneIndex.leftFoot,
        AutoMovieEngineBoneIndex.rightFoot,
      ]) {
        assert.ok(
          vclose(a[bone]!.worldPosition, nativeA[bone]!.worldPosition, SLIP),
          `leader foot at ${t} s`,
        );
        assert.ok(
          vclose(b[bone]!.worldPosition, nativeB[bone]!.worldPosition, SLIP),
          `follower foot at ${t} s`,
        );
      }
    }
    for (const { context, motion, sample, display } of [
      { context: leader, motion: leaderMotion, sample: leaderAt, display: leadDisplay },
      { context: follower, motion: followerMotion, sample: followerAt, display: followDisplay },
    ]) for (const rocker of ["heel", "toe"] as const) {
      const foot = motion.contacts.find((contact) => contact.socket === rocker &&
        contact.start * motion.end > followingClock.time("walk") && contact.end > contact.start);
      assert.ok(
        foot?.support.kind === "ground",
        `${context.subject} ${rocker} contact`,
      );
      const footSide = foot.part === "leftFoot" ? "Left" : "Right";
      const socket = context.body.surfaces.sockets[`${rocker}${footSide}`];
      const points = [foot.start, (foot.start + foot.end) / 2].map((share) => {
        const bone = display(sample(share * motion.end)).bones[AutoMovieEngineBoneIndex[socket.bone]]!;
        return AutoMovieEngineRigidTransform.preparePoint(AutoMovieEngineRigidTransform.bone(bone))(
          socket.point,
        );
      });
      assert.ok(
        Math.abs(points[0]!.y) <= SLIP && vclose(points[0]!, points[1]!, SLIP),
        `${context.subject} stationary ${rocker}`,
      );
    }
  });
});

/**
 * `AutoMovieMotionHumanMeeting.share` gives every role the context's meeting
 * with each contact's frame and the meeting second; `wait` times a partner's
 * event.
 *
 * Scenarios:
 *
 * 1. The `handover` entry's kind, named by the kind and both roles' hands, with
 *    the acting performer's role and the partner's, is passed to the
 *    context's meeting. Each role's frame stands at its contact taken from the
 *    meeting's frame (origin (1, 0, 2), heading 30°) into the world. A contact
 *    without a normal faces the heading; one whose local normal is +X turns
 *    +Y onto +X turned by the heading, `(cos 30°, 0, -sin 30°)`. The meeting's
 *    stroke at film 5.5 reads 1.5 s into an action started at 4.
 * 2. A meeting the acting performer plays no role in is refused as `participant`
 *    on `roles`.
 * 3. `wait` on a partner whose `release` event falls at share 0.5 of a 2 s plan
 *    started at film 3 returns 4 + 0.25 - 4 = 0.25 s with a 0.25 s delay; an
 *    unknown event is refused as `participant` on `partner`.
 * 4. `cue` gives a part carrying one cue at the instant and writing nothing;
 *    `wait` on a horse whose plan names `leftForeTouchdown3` at film 6 returns
 *    6 + 0.1 - 4; an instant the plan lacks is refused.
 */
describe("meeting share", () => {
  test("`AutoMovieMotionHumanMeeting.share` gives every role the context's meeting with each contact's frame and the meeting second; `wait` times a partner's event", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rest: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
      { x: 0, y: 0, z: 0 },
      0,
    );
    const asked: string[] = [];
    const meeting: IAutoMovieMotionMeeting = {
      kind: "handover",
      frame: { origin: { x: 1, y: 0, z: 2 }, yaw: 30 },
      contacts: {
        giver: { x: 0, y: 1, z: 0.4 },
        receiver: { x: 0, y: 1, z: 0.5 },
      },
      normals: { receiver: { x: 1, y: 0, z: 0 } },
      instants: { ready: 5, stroke: 5.5, relax: 6 },
      roles: [
        { name: "giver", subject: "a" },
        { name: "receiver", subject: "b" },
      ],
      solid: true,
    } as IAutoMovieMotionMeeting;
    const partner: IAutoMovieMotionHumanPlacedAction = {
      subject: "b",
      name: "give",
      family: "give",
      params: {},
      offset: 3,
      entryTime: 3,
      end: 5,
      motion: {
        ...preparedMotion.part(),
        end: 2,
        interrupts: {},
        events: [{ name: "release", time: 1 }],
      },
    };
    const authored: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { subject: "a", posture: rest });
    const context: IAutoMovieMotionHumanActionContext<object> = {
      ...authored,
      offset: 4,
      meeting: (
        kind: IAutoMovieMotionMeetingKind,
        role: string,
        partner?:
          | IAutoMovieMotionHumanActionContext.IPartner
          | readonly IAutoMovieMotionHumanActionContext.IPartner[],
      ): IAutoMovieMotionMeeting.IResult => {
        const partners: readonly IAutoMovieMotionHumanActionContext.IPartner[] =
          partner === undefined ? [] : "subject" in partner ? [partner] : partner;
        asked.push(
          `${kind.name}:${kind.roles.join("+")}:${role}:${partners.map((p: IAutoMovieMotionHumanActionContext.IPartner): string => `${p.role}=${p.subject}`).join(",")}`,
        );
        return { success: true, value: meeting };
      },
      action: (anchor: string): ReturnType<IAutoMovieMotionHumanActionContext["action"]> =>
        anchor === "give-1" ? { success: true, value: partner } : authored.action(anchor),
    };

    // 1. Share.
    const shared: IAutoMovieMotionHumanMeeting.IShared =
      requireMotionValue(AutoMovieMotionHumanMeeting.share(context, {
        kind: "handover",
        roles: [
          { name: "giver", subject: "a", side: "right" },
          { name: "receiver", subject: "b", side: "right" },
        ],
      }));
    const heading: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
      30,
    );
    const yaw: number = Math.PI / 6;
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      shared.frames.receiver!.rotation,
      { x: 0, y: 1, z: 0 },
    );
    assert.ok(asked[0] ===
        "handover:giver=right,receiver=right:giver+receiver:giver:receiver=b" &&
        qclose(shared.frames.giver!.rotation, heading, 1e-12) &&
        vclose(
          shared.frames.giver!.position,
          { x: 1 + 0.4 * Math.sin(yaw), y: 1, z: 2 + 0.4 * Math.cos(yaw) },
          1e-12,
        ) &&
        vclose(up, { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) }, 1e-12) &&
        nclose(shared.time, 1.5, 1e-12), "shared meeting, frames and second");

    // 2. Not a role.
    assert.equal(readMotionFinding(AutoMovieMotionHumanMeeting.share(context, {
          kind: "handover",
          roles: [
            { name: "giver", subject: "c", side: "right" },
            { name: "receiver", subject: "b", side: "right" },
          ],
        })).axis, "roles", "no role for the acting performer is refused");

    // 3. Wait.
    const release: ReturnType<typeof AutoMovieMotionHumanMeeting.wait> =
        AutoMovieMotionHumanMeeting.wait(context, {
          partner: "give-1",
          event: "release",
          delay: 0.25,
        });
    assert.ok(release.success && nclose(release.value, 0.25, 1e-12), "wait on the partner's release");
    const graspWait: ReturnType<typeof AutoMovieMotionHumanMeeting.wait> =
        AutoMovieMotionHumanMeeting.wait(context, {
          partner: "give-1",
          event: "grasp",
          delay: 0,
        });
    assert.equal(graspWait.success, false, "an unknown event is refused");
    assert.equal(graspWait.errors[0]?.axis, "partner");

    // 4. A cue to an entity, and waiting on an entity's instant.
    const cued: IAutoMovieMotionHumanPreparedPart =
      AutoMovieMotionHumanMeeting.cue(context, {
        phases: requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
          approach: { type: "at", time: 1.25 },
        })),
        entity: "horse",
        name: "legAid",
        at: "contact",
      });
    assert.ok(cued.tracks.length === 0 &&
        cued.cues?.length === 1 &&
        cued.cues[0]!.entity === "horse" &&
        cued.cues[0]!.name === "legAid" &&
        cued.cues[0]!.time === 1.25, "a cue part carries the cue and writes nothing");
    const riding: IAutoMovieMotionHumanActionContext<object> = {
      ...context,
      entity: (id: string): IAutoMovieMotionEntityReader => {
        if (id !== "horse") throw new Error(`no entity ${id}`);
        return {
          instant: (name: string): number | undefined =>
            name === "leftForeTouchdown3" ? 6 : undefined,
        } as unknown as IAutoMovieMotionEntityReader;
      },
    };
    const touchdown: ReturnType<typeof AutoMovieMotionHumanMeeting.wait> =
        AutoMovieMotionHumanMeeting.wait(riding, {
          partner: "horse",
          event: "leftForeTouchdown3",
          delay: 0.1,
        });
    assert.ok(touchdown.success && nclose(touchdown.value, 6 + 0.1 - 4, 1e-12), "wait on an entity's instant");
    const missingTouchdown: ReturnType<typeof AutoMovieMotionHumanMeeting.wait> =
          AutoMovieMotionHumanMeeting.wait(riding, {
            partner: "horse",
            event: "rightHindTouchdown9",
            delay: 0,
          });
    assert.equal(missingTouchdown.success, false);
    assert.equal(missingTouchdown.errors[0]?.axis, "partner");
  });
});

/**
 * A back-to-back meeting requires a distinct role and performer for each back.
 *
 * Scenarios:
 *
 * 1. Two performers assigned `first` refuse on the second role name.
 * 2. One performer assigned both `first` and `second` refuses on the second
 *    subject.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the two invalid cast assignments and their refusal axes.
 * @evidence contracts/development/testing.md#behavioral-verification Calls Meeting.share through the public entry on a stored body. The isolated context requires explicit setup for every meeting read.
 * @evidence contracts/development/testing.md#independent-expectations Varies the role name and performer independently, so each second entry violates exactly one cast constraint.
 */
describe("meeting share cast", () => {
  test("A back-to-back meeting requires a distinct role and performer for each back", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { subject: "a" },
    );
    const first: IAutoMovieMotionHumanMeeting.IShareRole = {
      name: "first",
      subject: "a",
      side: "right",
    };
    const repeatRole = readMotionFinding(AutoMovieMotionHumanMeeting.share(context, {
          kind: "backToBack",
          roles: [first, { ...first, subject: "b" }],
        }));
    assert.ok(repeatRole?.kind === "parameter" &&
        repeatRole.axis === "roles[1].name" &&
        repeatRole.value === "first", "the second use of a role name is refused");

    const repeatSubject = readMotionFinding(AutoMovieMotionHumanMeeting.share(context, {
          kind: "backToBack",
          roles: [first, { ...first, name: "second" }],
        }));
    assert.ok(repeatSubject?.kind === "participant" &&
        repeatSubject.axis === "roles[1].subject" &&
        repeatSubject.value === "a", "the second use of a performer is refused");
  });
});

/**
 * `AutoMovieMotionHumanMeeting.share` with a given second keeps the kind's
 * dwell: the roles meet no earlier than `at` and part after `hold`, or after
 * the entry's dwell when no hold is given.
 *
 * Two average men stand 0.6 m apart facing each other, and the initiator's law
 * shares a `fistBump` whose meeting is the performance's own (`motionMeeting`
 * over both roles), from an action started at 0.
 *
 * Scenarios:
 *
 * 1. An authored window from 2 to 2.1 s sets the contact, release and dwell.
 * 2. `at` 2 and no hold: the contact falls at 2 s and lasts the entry's rebound,
 *    between its elite 0.06 s and novice 0.1 s.
 * 3. `at` 0, before the natural contact, and `hold` 0.4: the meeting keeps its
 *    natural contact second (the share without `at`) and parts 0.4 s later.
 * 4. A role whose action starts at 5 s reads a meeting its partner planned from 0
 *    s, whose contact falls before 5 s: it is refused as `participant` on
 *    `roles`, its value the contact's second.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Explains how the authored time and dwell interact with a meeting's natural timing.
 * @evidence contracts/development/testing.md#behavioral-verification Observes returned contact and release instants and an incompatible role entry through the public share command.
 * @evidence contracts/development/testing.md#independent-expectations The authored window and dwell determine their expected timing, and the fist bump's published rebound bounds its default dwell.
 */
describe("meeting share window", () => {
  test("`AutoMovieMotionHumanMeeting.share` with a given second keeps the kind's dwell: the roles meet no earlier than `at` and part after `hold`, or after the entry's dwell when no hold is given", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    function role(
      name: string,
      subject: string,
      at: IAutoMovieVector3,
      yaw: number,
    ): IAutoMovieMotionMeetingRole {
      const posture: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
        at,
        yaw,
      );
      const pose: IAutoMoviePose = AutoMovieMotionHumanPosture.prepareDisplay(body)(
        posture,
      );
      return {
        name,
        subject,
        body,
        posture,
        bones: body.poseResolution.resolveMap(pose),
        entry: { posture, pose },
      };
    }
    const initiator: IAutoMovieMotionMeetingRole = role(
      "initiator",
      "a",
      { x: 0, y: 0, z: 0 },
      0,
    );
    const responder: IAutoMovieMotionMeetingRole = role(
      "responder",
      "b",
      { x: 0, y: 0, z: 0.6 },
      180,
    );
    const context: IAutoMovieMotionHumanActionContext<object> =
      motionActionContext(
        body,
        {},
        {
          subject: "a",
          posture: initiator.entry!.posture,
          meeting: (
            kind: IAutoMovieMotionMeetingKind,
            _role: string,
            _partner?: unknown,
            window?: IAutoMovieMotionMeeting.IWindow,
          ): IAutoMovieMotionMeeting.IResult =>
            prepareMotionMeeting(kind)([initiator, responder], { start: 0 }, window),
        },
      );
    function share(
      extra: Pick<IAutoMovieMotionHumanMeeting.IShareOrdinary, "time" | "hold" | "window">,
    ): IAutoMovieMotionHumanMeeting.IShared {
      return requireMotionValue(AutoMovieMotionHumanMeeting.share(context, {
        kind: "fistBump",
        roles: [
          { name: "initiator", subject: "a", side: "right" },
          { name: "responder", subject: "b", side: "right" },
        ],
        ...extra,
      }));
    }

    // 1. An authored contact window.
    const held: IAutoMovieMotionHumanMeeting.IShared = share({
      window: { start: 2, end: 2.1 },
    });
    assert.ok(nclose(held.meeting.instants.stroke, 2, 1e-12) &&
        nclose(held.meeting.instants.relax, 2.1, 1e-12) &&
        nclose(held.time, 2, 1e-12) &&
        nclose(AutoMovieMotionHumanMeeting.dwell(held), 0.1, 1e-12), "a given second and hold meet then and part after the hold");

    // 2. A given second and the entry's dwell.
    const rebound: IAutoMovieMotionHumanMeeting.IShared = share({ time: 2 });
    const dwell: number =
      rebound.meeting.instants.relax - rebound.meeting.instants.stroke;
    assert.ok(nclose(rebound.meeting.instants.stroke, 2, 1e-12) &&
        dwell >= 0.06 - 1e-12 &&
        dwell <= 0.1 + 1e-12, "a given second keeps the entry's rebound");

    // 3. A second before the natural contact.
    const natural: number = share({}).meeting.instants.stroke;
    const early: IAutoMovieMotionHumanMeeting.IShared = share({
      time: 0,
      hold: 0.4,
    });
    assert.ok(natural > 0 &&
        nclose(early.meeting.instants.stroke, natural, 1e-12) &&
        nclose(early.meeting.instants.relax, natural + 0.4, 1e-12), "a second before the natural contact keeps the natural one and the hold");

    // 4. A contact before this action starts.
    const late: IAutoMovieMotionHumanActionContext<object> = motionActionContext(
      body,
      {},
      {
        subject: "a",
        posture: initiator.entry!.posture,
        offset: 5,
        meeting: (
          kind: IAutoMovieMotionMeetingKind,
          _role: string,
          _partner?: unknown,
          window?: IAutoMovieMotionMeeting.IWindow,
        ): IAutoMovieMotionMeeting.IResult =>
          prepareMotionMeeting(kind)([initiator, responder], { start: 0 }, window),
      },
    );
    const refused = readMotionFinding(AutoMovieMotionHumanMeeting.share(late, {
        kind: "fistBump",
        roles: [
          { name: "initiator", subject: "a", side: "right" },
          { name: "responder", subject: "b", side: "right" },
        ],
      }));
    assert.ok(refused.kind === "participant" &&
        refused.axis === "roles" &&
        typeof refused.value === "number" &&
        nclose(refused.value, natural, 1e-12), "a contact before this action starts is refused");
  });
});
