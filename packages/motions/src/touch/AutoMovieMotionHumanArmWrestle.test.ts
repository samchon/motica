import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { AutoMovieArchetypeTable } from "@automovie/archetypes";
import { nclose, vclose } from "@automovie/config";
import { AutoMovieEngineBoneIndex, AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmWrestle,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionMeeting,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanSocial,
} from "../index";
import { prepareFrame } from "../internal/hand-placement/human-hand/prepareFrame";
import { motionMeetingMet } from "../internal/meeting-timing/motionMeetingMet";
import { prepareSocket } from "../internal/seated-placement/seated/prepareSocket";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

const contest: IAutoMovieMotionHumanArmWrestle.IContest = {
  table: { x: 0, y: 0.736, z: 0 },
  surface: { prop: "table", point: "top" },
  sway: 4,
  pin: 15,
  timing: { approach: 1.25, ready: 0.3, struggle: 3, press: 0.6, hold: 0.5, recover: 1 },
};

describe("AutoMovieMotionHumanSocial.armWrestleRole", () => {
  /**
   * @evidence contracts/development/testing.md#behavioral-verification Plans both public roles, then samples their tableside contacts and shared cues without preparing a film.
   */
  test("shares the clasp, elbow bearings and pin across unequal starting times", async () => {
    const body = await humanFixtureBody("m-average");
    const table = AutoMovieMotionHumanObject.prop("table", requireArchetypeFixture(AutoMovieArchetypeTable.create({ kind: "dining" })), {
      at: { x: 0, y: 0, z: 0 }, yaw: 0,
    });
    // Stand 10 cm ahead of the chair. Place its front edge so the seated
    // socket, not the preceding standing root, is 55 cm from the clasp.
    const standing: number = 0.55 + AutoMovieMotionHumanBase.seatPoint(body, chair(body, 0, 0)).z;
    const entries: ReturnType<typeof seated>[] = [
      seated(body, "challenger", "loser", -standing, 0, 0),
      seated(body, "champion", "winner", standing, 180, 0.2),
    ];
    const socket: ReturnType<typeof prepareSocket> = prepareSocket(body);
    const seats: number[] = entries.map(({ role }: ReturnType<typeof seated>): number =>
      socket(role.entry!.posture).z,
    );
    assert.ok(
      nclose(seats[0]!, -0.55, AutoMovieEngineFilmTolerance.SITE) &&
      nclose(seats[1]!, 0.55, AutoMovieEngineFilmTolerance.SITE),
      `the seated contestants' sockets must face the table at ±0.55 m, got ${seats.join(", ")} m`,
    );
    const motions = entries.map(({ role, start, base, supports }, index) => {
      const other = entries[1 - index]!.role;
      const params: IAutoMovieMotionHumanArmWrestle.IParams = {
        ...contest, role: role.name === "winner" ? "winner" : "loser", partner: other.subject,
      };
      const context = motionActionContext(body, params, {
        subject: role.subject, offset: start, base, supports, props: [table],
        posture: role.entry!.posture, pose: role.entry!.pose,
        partners: [{ subject: other.subject, body, plan: {
          end: 10, events: [], contacts: [], posture: () => other.entry!.posture,
        } }],
        meeting: (kind) => motionMeetingMet(kind, entries.map((entry) => entry.role), { start: 0 }),
      });
      return requireMotionValue(AutoMovieMotionHumanSocial.armWrestleRole({
        ...context,
        prop: (subject) => ({ ...context.prop(subject), restsThrough: () => true }),
      }));
    });
    const cues = motions.map((motion, index) => new Map(motion.events.map(
      ({ name, time }) => [name, time + entries[index]!.start],
    )));
    const expected = { set: 1.45, go: 1.75, turn: 4.75, pin: 5.35, relax: 5.85 };
    for (const cue of cues) {
      assert.deepEqual([...cue.keys()], Object.keys(expected));
      for (const [name, time] of Object.entries(expected)) assert.ok(nclose(cue.get(name)!, time, 1e-9));
    }
    const palm = prepareFrame(body, "right", "palm", "flat");
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const reads = motions.map((motion, index) => {
      const { role, start } = entries[index]!;
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const elbow = motion.contacts.find(({ part }) => part === "rightLowerArm");
      assert.equal(elbow?.kind, "bear");
      assert.equal(elbow?.support.kind, "prop");
      assert.ok(elbow?.material);
      assert.equal(motion.contacts.find(({ part }) => part === "rightHand")?.kind, "grip");
      return (time: number) => body.poseResolution.resolveMap(display(read(time - start, [], undefined, role.entry!.posture)));
    });
    const [start, pin] = [expected.set, expected.pin].map((time) => reads.map((read) => read(time)));
    for (const key of [start!, pin!]) {
      const first = palm(key[0]!);
      const second = palm(key[1]!);
      assert.ok(vclose(first.point, second.point, 2 * AutoMovieEngineFilmTolerance.SITE));
    }
    for (const [index, bones] of pin!.entries()) {
      const neutral = start![index]!;
      assert.ok(palm(bones).point.y < palm(neutral).point.y);
      const elbow = AutoMovieEngineBoneIndex.rightLowerArm;
      assert.ok(vclose(bones[elbow]!.worldPosition, neutral[elbow]!.worldPosition, AutoMovieEngineFilmTolerance.SITE));
    }
  });

  test("reports each missing tabletop prop once when one elbow shares the table face", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const first: ReturnType<typeof seated> = seated(body, "challenger", "loser", -0.55, 0, 0);
    const second: ReturnType<typeof seated> = seated(body, "champion", "winner", 0.55, 180, 0.2);
    const params: IAutoMovieMotionHumanArmWrestle.IParams = {
      ...contest,
      role: "loser",
      partner: second.role.subject,
      pad: { ...contest.surface },
      partnerPad: { prop: "pad", point: "top" },
    };
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanArmWrestle.IParams> =
      motionActionContext(body, params, {
        subject: first.role.subject,
        base: first.base,
        supports: first.supports,
        posture: first.role.entry!.posture,
        pose: first.role.entry!.pose,
        meeting: (kind: IAutoMovieMotionMeetingKind): IAutoMovieMotionMeeting.IResult =>
          motionMeetingMet(kind, [first.role, second.role], { start: 0 }),
      });
    const result: ReturnType<typeof AutoMovieMotionHumanSocial.armWrestleRole> =
      AutoMovieMotionHumanSocial.armWrestleRole(context);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors.length, 2);
    assert.equal(result.errors[0]?.value, "table");
    assert.equal(result.errors[1]?.value, "pad");
  });

  test("refuses a standing role or a zero-length press before looking up the table", async () => {
    const body = await humanFixtureBody("m-average");
    const params = { ...contest, role: "winner" as const, partner: "rival" };
    const standing: ReturnType<typeof AutoMovieMotionHumanSocial.armWrestleRole> =
      AutoMovieMotionHumanSocial.armWrestleRole(motionActionContext(body, params));
    assert.ok(!standing.success);
    assert.equal(standing.errors[0]?.axis, "roles");
    const invalid = { ...params, timing: { ...params.timing, press: 0 } };
    const short: ReturnType<typeof AutoMovieMotionHumanSocial.armWrestleRole> =
      AutoMovieMotionHumanSocial.armWrestleRole(motionActionContext(body, invalid, { base: { kind: "seated" } }));
    assert.ok(!short.success);
    assert.equal(short.errors[0]?.axis, "timing.press");
  });
});

function seated(
  body: IAutoMovieMotionHumanBody,
  subject: string,
  name: string,
  z: number,
  yaw: number,
  start: number,
) {
  const inPlace = motionActionContext(body, {}, { at: { x: 0, y: 0, z }, yaw, subject });
  const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lower" | "touch" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(inPlace, {
    phases: [
      { name: "lower", length: 3.2, fixed: true, event: false },
      { name: "touch", length: 2.5, fixed: true, event: false },
      { name: "settle", length: 1, fixed: true, event: false },
    ],
  }));
  const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(inPlace, {
    phases,
    base: requireMotionValue(AutoMovieMotionHumanBase.sitDown(inPlace, {
      phases, times: { contact: "touch", seated: "settle" },
      seat: chair(body, z, yaw),
    })),
    parts: [],
  }));
  assert.ok(plan.ends);
  const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, plan)(plan.end, [], undefined, inPlace.entry.posture);
  const pose = AutoMovieMotionHumanPosture.prepareDisplay(body)(posture);
  const role: IAutoMovieMotionMeetingRole = {
    name, subject, body, posture, bones: body.poseResolution.resolveMap(pose), start,
    entry: { pose, posture }, seated: true,
  };
  return { role, start, base: plan.ends, supports: plan.contacts.filter(({ end }) => end === 1) };
}

function chair(
  body: IAutoMovieMotionHumanBody,
  standing: number,
  yaw: number,
): IAutoMovieMotionHumanSeated.ISeat {
  return {
    at: {
      x: 0,
      y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
      z: standing - 0.1 * Math.cos(yaw * Math.PI / 180),
    },
    yaw,
    depth: 0.45,
  };
}
