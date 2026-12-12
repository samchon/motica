import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  AutoMovieHumanSide,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanExpression,
} from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("everyday expression plan", () => {
  /**
   * Check the authored beats, contact sites and cuts of the expressive actions.
   *
   * Scenarios:
   *
   * 1. Six laugh peaks fit the 1.26 s voiced window. One seed replays the
   *    peaks and another moves them while the sound cue and recovery stay fixed.
   * 2. The scream and shout have different jaw and head poses at their cues.
   *    A zero dwell is admitted and a negative dwell is refused.
   * 3. The four pain guards hold their anatomical sites, retain both foot
   *    contacts and permit a cut after release. Either hand's back meets the
   *    lumbar site with opposed normals through the hold. An occupied hand
   *    refuses the same plan the free hand admits.
   * 4. The palm follows its cheek from `cover` to `release`, with eight sobs
   *    during the contact, two planted feet and a cut that opens on release.
   * 5. A hand already holding a prop refuses before making the face contact.
   *
   * Take-wide verdicts belong to the bake and the e2e template (#5009).
   */
  async function checkExpression(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const laugh: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExpression.laugh(
      motionActionContext(body, {}, { seed: "laugh", offset: 8 }),
    ));
    const replay: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExpression.laugh(
      motionActionContext(body, {}, { seed: "laugh", offset: 8 }),
    ));
    const alternate: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExpression.laugh(
      motionActionContext(body, {}, { seed: "another laugh", offset: 8 }),
    ));
    for (const plan of [laugh, replay, alternate])
      checkBeat("laugh", plan, "voice", 0.125, "recover", 1.385, 1.76);
    const notes: readonly IAutoMovieMotionEvent[] = laugh.events.filter(isNote);
    const repeated: readonly IAutoMovieMotionEvent[] = replay.events.filter(
      isNote,
    );
    const changed: readonly IAutoMovieMotionEvent[] = alternate.events.filter(
      isNote,
    );
    assert.deepStrictEqual(notes.map((note) => note.name), ["note1", "note2", "note3", "note4", "note5", "note6"], "laugh note names");
    assert.ok((() =>
      notes.every((note, index) =>
        note.time > (notes[index - 1]?.time ?? 0.125) && note.time < 1.385,
      ))(), "six increasing peaks inside the voiced window");
    assert.ok((() =>
      notes.every((note, index) =>
        note.name === repeated[index]?.name &&
        nclose(note.time, repeated[index]!.time, EPSILON),
      ))(), "the same seed replays every note");
    assert.ok((() =>
      notes.some(
        (note, index) => !nclose(note.time, changed[index]!.time, EPSILON),
      ))(), "another seed changes a peak time");
    for (const bone of [
      "jaw",
      "chest",
      "leftShoulder",
      "rightShoulder",
    ] as const) {
      const pulse: IAutoMovieMotionHumanPreparedJoint = joint(laugh, bone);
      assert.ok((() =>
        nclose(pulse.start, 0.125, EPSILON) && nclose(pulse.end, 1.385, EPSILON))(), `${bone} pulses during the laugh notes`);
    }

    for (const row of VOCAL_ROWS) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExpression.vocalize(
        motionActionContext(body, row.params),
      ));
      const kind: string = row.params.kind;
      checkBeat(kind, plan, "voice", row.voice, "recover", row.recover, row.end);
      assert.ok((() =>
        nclose(joint(plan, "jaw").angles.coefficients[0]!, row.jaw, EPSILON) &&
        nclose(joint(plan, "head").angles.coefficients[0]!, row.head, EPSILON))(), `${kind} uses its own jaw and head angles`);
      assert.deepStrictEqual(handContacts(plan), [], `${kind} keeps the hands free`);
    }
    const negative: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanExpression.vocalize(
      motionActionContext(body, { kind: "shout" as const, hold: -0.001 }),
    ));
    assert.deepStrictEqual([negative.kind, negative.axis], ["parameter", "phases[1].length"], "negative vocal hold");

    for (const row of PAIN_ROWS) {
      const { params, side, region, bone, release, end }: IPainRow = row;
      const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpression.IPainClutch> =
        motionActionContext(body, params, { subject: "actor" });
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanExpression.painClutch(context));
      checkBeat(params.site, plan, "grip", 0.625, "release", release, end);
      const contacts: readonly IAutoMovieMotionHumanPreparedContact[] = handContacts(
        plan,
      );
      assert.deepStrictEqual(contacts.map((c) => ({
          part: c.part,
          kind: c.kind,
          support: c.support,
        })), [
          {
            part: `${side}Hand`,
            kind: "grip",
            support: { kind: "person", subject: "actor", type: "region", region },
          },
        ], `${params.site} clutches its own site`);
      assert.ok((() =>
        nclose(contacts[0]!.start * end, 0.625, EPSILON) &&
        nclose(contacts[0]!.end * end, release, EPSILON))(), `${params.site} holds only from grip to release`);
      assert.ok((() =>
        plan.tracks.some((track: IAutoMovieMotionHumanPreparedTrack): boolean => {
          if (track.type !== "limb" || track.limb !== `${side}Arm` || track.source === undefined)
            return false;
          const frame: IAutoMovieMotionFrameTarget | undefined = plan.inputs[track.source]?.target;
          return frame?.type === "link" && frame.link === bone;
        }))(), `${params.site} grip rides its own anatomical frame`);
      assert.deepStrictEqual(plan.holds, [], `${params.site} transfers no object`);
      if (params.site === "back")
        checkLowerBackContact(context, plan, side, contacts[0]!, release);
    }
    const params: AutoMovieMotionHumanExpression.IPainClutch = { site: "head" };
    const busy: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanExpression.painClutch(
      motionActionContext(body, params, { holds: { right: "bag" } }),
    ));
    assert.deepStrictEqual([busy.kind, busy.axis, busy.value], ["affordance", "hand", "bag"], "an occupied right hand cannot clutch");
    const bearing: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanExpression.painClutch(
      motionActionContext(body, params, {
        supports: [{ part: "rightHand", kind: "bear", support: { kind: "ground" } }],
      }),
    ));
    assert.deepStrictEqual([bearing.kind, bearing.axis, bearing.value], ["affordance", "hand", "rightHand"], "a supporting hand cannot clutch");
    const negativeClutch: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanExpression.painClutch(
      motionActionContext(body, { ...params, hold: -0.001 }),
    ));
    assert.deepStrictEqual([negativeClutch.kind, negativeClutch.axis], ["parameter", "phases[1].length"], "negative clutch hold");
    checkCoveredCry(body);
  }

  function checkCoveredCry(body: IAutoMovieMotionHumanBody): void {
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExpression.cry(
      motionActionContext(body, {}, { subject: "actor", seed: "covered-cry" }),
    ));
    checkBeat("cry", plan, "cover", 0.625, "release", 4.625, 5.125);
    const contacts: readonly IAutoMovieMotionHumanPreparedContact[] =
      handContacts(plan);
    assert.deepStrictEqual(contacts.map(({ part, kind, support }) => ({ part, kind, support })), [
        {
          part: "rightHand",
          kind: "grip",
          support: { kind: "person", subject: "actor", region: "cheekRight" },
        },
      ], "the right palm covers its own cheek");
    assert.ok(nclose(contacts[0]!.start * plan.end, 0.625, EPSILON) &&
        nclose(contacts[0]!.end * plan.end, 4.625, EPSILON), "the hand's contact starts at cover and ends at release");
    const sobs: readonly IAutoMovieMotionEvent[] = plan.events.filter((event) =>
      event.name.startsWith("sob"),
    );
    assert.deepStrictEqual(sobs.map((event) => event.name), ["sob1", "sob2", "sob3", "sob4", "sob5", "sob6", "sob7", "sob8"], "the covered cry has eight sobs");
    assert.ok((() =>
      sobs.every(
        (event, i) =>
          event.time > (sobs[i - 1]?.time ?? 0.625) && event.time < 4.625,
      ))(), "every sob peaks while the palm is at the cheek");
    const refused = AutoMovieMotionHumanExpression.cry(
      motionActionContext(body, {}, { holds: { right: "bag" } }),
    );
    assert.equal(refused.success, false);
    assert.equal(refused.value, null);
    const busy = refused.errors[0];
    assert.deepStrictEqual([busy?.kind, busy?.axis, busy?.value], ["affordance", "hand", "bag"], "an occupied right hand cannot cover the face");
  }

  /**
   * Check the neck and shoulder rows of the self-action roll.
   *
   * Scenarios:
   * 1. One neck roll and the two default shoulder rolls publish peaks inside
   *    the roll window and use only their named joints.
   * 2. A different film offset leaves the same seed's local cues intact.
   * 3. A zero repetition count refuses.
   */
  async function checkRolls(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [params, bones, count] of [
      [{ kind: "neckRoll", count: 1 }, ["neck"], 1],
      [{ kind: "shoulderRoll" }, ["leftShoulder", "rightShoulder"], 2],
    ] as const) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExpression.selfAction(
        motionActionContext(body, params, { seed: "roll", offset: 4 }),
      ));
      const replay: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExpression.selfAction(
        motionActionContext(body, params, { seed: "roll", offset: 12 }),
      ));
      const start: number = 0.4;
      const stop: number = start + count;
      const peaks: readonly IAutoMovieMotionEvent[] = plan.events.filter(
        ({ name }) => name.startsWith("rollPeak"),
      );
      const replayed: readonly IAutoMovieMotionEvent[] = replay.events.filter(
        ({ name }) => name.startsWith("rollPeak"),
      );
      checkBeat(
        params.kind,
        plan,
        "strokeStart",
        start,
        "recover",
        stop + 0.15,
        stop + 0.55,
      );
      assert.deepStrictEqual(peaks.length, count, `${params.kind} peak count`);
      assert.ok(peaks.every(({ name, time }, index) =>
          name === `rollPeak${index + 1}` &&
          time > (peaks[index - 1]?.time ?? start) && time < stop &&
          nclose(time, replayed[index]?.time ?? -1, EPSILON),
        ), `${params.kind} replays every peak inside the roll window`);
      assert.deepStrictEqual(plan.tracks.flatMap((track) =>
          track.type === "joint" && track.blend === "add" ? [track.bone] : [],
        ), [...bones], `${params.kind} acts only on the named joints`);
      assert.deepStrictEqual(handContacts(plan), [], `${params.kind} makes no hand contact`);
    }
    const refusal = AutoMovieMotionHumanExpression.selfAction(
      motionActionContext(body, { kind: "neckRoll", count: 0 }),
    );
    assert.equal(refusal.success, false);
    assert.equal(refusal.value, null);
    assert.deepStrictEqual([refusal.errors[0]?.kind, refusal.errors[0]?.axis], ["parameter", "count"], "zero roll count");
  }

  /** Check the two displayed skin surfaces over the lumbar hold. */
  function checkLowerBackContact(
    context: IAutoMovieMotionHumanActionContext,
    plan: IAutoMovieMotionHumanPrepared,
    side: AutoMovieHumanSide,
    contact: IAutoMovieMotionHumanPreparedContact,
    release: number,
  ): void {
    const { body } = context;
    const region = side === "left" ? "handBackLeft" : "handBackRight";
    assert.deepStrictEqual(contact.region, region, `${side} hand's contacting surface`);
    const back: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.regions.lowerBack;
    const hand: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.regions[region];
    const readBack =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
        back,
      );
    const readHand =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
        hand,
      );
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const display = motionActionContext.prepareDisplay(body);
    const still: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const opposed: number = -Math.cos(
      (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180,
    );
    for (const time of [(0.625 + release) / 2, 0.625]) {
      const beneath: motionActionContext.IDisplay = display(
        read(time, [], ["trunk"], context.entry.posture),
      );
      const spine: IAutoMovieResolvedBone =
        beneath.bones[AutoMovieEngineBoneIndex[back.bone]]!;
      const frame: IAutoMovieMotionFrameSample = {
        transform: {
          position: spine.worldPosition,
          rotation: spine.worldRotation,
        },
        velocity: still,
        angularVelocity: still,
        acceleration: still,
      };
      const bones: motionActionContext.IDisplay["bones"] = display(
        read(time, [frame], undefined, context.entry.posture),
      ).bones;
      const touched = readBack(bones[AutoMovieEngineBoneIndex[back.bone]]!);
      const effector = readHand(bones[AutoMovieEngineBoneIndex[hand.bone]]!);
      const gap: number = AutoMovieEngineVector3.distance(
        effector.point,
        touched.point,
      );
      const facing: number = AutoMovieEngineVector3.dot(
        effector.normal,
        touched.normal,
      );
      assert.ok(gap <= AutoMovieEngineFilmTolerance.SITE && facing <= opposed, `${side} hand meets the lumbar site with opposed normals at ${time} s (${gap} m, normal dot ${facing})`);
    }
  }

  function isNote(event: IAutoMovieMotionEvent): boolean {
    return event.name.startsWith("note");
  }

  function joint(
    plan: IAutoMovieMotionHumanPrepared,
    bone: AutoMovieHumanoidBone,
  ): IAutoMovieMotionHumanPreparedJoint {
    return plan.tracks.find(
      (track: IAutoMovieMotionHumanPreparedTrack): track is IAutoMovieMotionHumanPreparedJoint =>
        track.type === "joint" && track.bone === bone && track.blend === "add",
    )!;
  }

  function handContacts(
    plan: IAutoMovieMotionHumanPrepared,
  ): readonly IAutoMovieMotionHumanPreparedContact[] {
    return plan.contacts.filter((contact: IAutoMovieMotionHumanPreparedContact): boolean =>
      contact.part === "leftHand" || contact.part === "rightHand",
    );
  }

  function checkBeat(
    name: string,
    plan: IAutoMovieMotionHumanPrepared,
    decisive: string,
    time: number,
    release: string,
    released: number,
    end: number,
  ): void {
    assert.deepStrictEqual(plan.decisive, decisive, `${name} decisive event`);
    for (const [event, at] of [[decisive, time], [release, released]] as const)
      assert.ok((() => {
        const matching: readonly IAutoMovieMotionEvent[] = plan.events.filter(
          (candidate: IAutoMovieMotionEvent): boolean => candidate.name === event,
        );
        return matching.length === 1 && nclose(matching[0]!.time, at, EPSILON);
      })(), `${name} ${event} at ${at} s`);
    assert.ok(nclose(plan.end, end, EPSILON), `${name} ends at ${end} s`);
    assert.ok((() =>
      (["leftFoot", "rightFoot"] as const).every((part) =>
        plan.contacts.some((contact) =>
          contact.part === part && contact.kind === "plant" &&
          contact.support.kind === "ground" && contact.start === 0 && contact.end === 1,
        ),
      ))(), `${name} preserves the entry stance`);
    assert.deepStrictEqual(Object.keys(plan.interrupts), ["any"], `${name} admits every destination after recovery`);
    assert.equal(plan.interrupts.any!.length, 1);
    const cut = plan.interrupts.any![0]!;
    assert.deepStrictEqual(cut.window, { start: release, end: 1 }, `${name} preserves its protected stroke`);
    assert.deepStrictEqual([cut.kind, cut.entry], ["inertialize", 0], `${name} cut kind`);
    assert.ok(nclose(cut.blend!, 0.15, EPSILON), `${name} preserves its 0.15 s recovery blend`);
  }

  interface IVocalRow {
    params: AutoMovieMotionHumanExpression.IVocalize;
    voice: number;
    recover: number;
    end: number;
    jaw: number;
    head: number;
  }

  const VOCAL_ROWS: readonly IVocalRow[] = [
    {
      params: { kind: "scream" },
      voice: 0.125,
      recover: 1,
      end: 1.375,
      jaw: 29,
      head: -10,
    },
    {
      params: { kind: "shout" },
      voice: 0.25,
      recover: 0.625,
      end: 1,
      jaw: 18,
      head: 4,
    },
    {
      params: { kind: "shout", hold: 0 },
      voice: 0.25,
      recover: 0.25,
      end: 0.625,
      jaw: 18,
      head: 4,
    },
  ];

  interface IPainRow {
    params: AutoMovieMotionHumanExpression.IPainClutch;
    side: AutoMovieHumanSide;
    region: AutoMovieHumanoidRegion;
    bone: AutoMovieHumanoidBone;
    release: number;
    end: number;
  }

  const PAIN_ROWS: readonly IPainRow[] = [
    {
      params: { site: "head" },
      side: "right",
      region: "templeRight",
      bone: "head",
      release: 1.375,
      end: 1.875,
    },
    {
      params: { site: "chest", hand: "left", hold: 0.5 },
      side: "left",
      region: "sternum",
      bone: "chest",
      release: 1.125,
      end: 1.625,
    },
    {
      params: { site: "back" },
      side: "right",
      region: "lowerBack",
      bone: "spine",
      release: 1.375,
      end: 1.875,
    },
    {
      params: { site: "back", hand: "left" },
      side: "left",
      region: "lowerBack",
      bone: "spine",
      release: 1.375,
      end: 1.875,
    },
    {
      params: { site: "neck", hand: "left" },
      side: "left",
      region: "neckLeft",
      bone: "neck",
      release: 1.375,
      end: 1.875,
    },
  ];

  const EPSILON: number = 1e-9;

  /**
   * Check everyday expression cues, self-contact and self-action roll plans.
   *
   * Scenarios:
   *
   * 1. Laughter, guards and a covered cry preserve cues, contacts and refusals in the plan.
   * 2. Neck and shoulder rolls stay on their named joints and replay their local cues.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The cases describe expression timing, contact and the named joints in the roll.
   * @evidence contracts/development/testing.md#behavioral-verification The cases use public expression and self-action plans.
   * @evidence contracts/development/testing.md#independent-expectations Authored cue seconds, anatomical sites and requested repetitions anchor the expectations.
   */
  test("Check everyday expression cues, self-contact and self-action roll plans", async () => {
    await checkExpression();
    await checkRolls();
  });
});
