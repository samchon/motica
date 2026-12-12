import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeBanknote,
  AutoMovieArchetypeBook,
  AutoMovieArchetypePlayingCard,
} from "@automovie/archetypes";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFingerActs,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPosture,
} from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { testAffordance } from "../internal/test/motions/testAffordance";
import { assertDeepClose } from "../internal/test/motions/assertDeepClose";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

describe("handling finger acts plan", () => {
  /** Check alternating contacts, recovery, fixed cues and refusal. */
  function verifyText(body: IAutoMovieMotionHumanBody): void {
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const left: ReturnType<typeof AutoMovieMotionHumanHandFrame.prepareOfPose> =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "left", "thumbPad");
    const right: ReturnType<typeof AutoMovieMotionHumanHandFrame.prepareOfPose> =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "thumbPad");
    const rest: IAutoMoviePose = display(REST);
    const leftKey: IAutoMovieMotionHumanHand.IFrame = left(
      display({
        ...REST,
        joints: { leftThumbDistal: [8, 0, 0] },
      }),
    );
    const rightKey: IAutoMovieMotionHumanHand.IFrame = right(
      display({
        ...REST,
        joints: { rightThumbDistal: [8, 0, 0] },
      }),
    );
    const screen: IAutoMovieMotionHumanProp = {
      subject: "screen",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      affordances: [
        testAffordance(
          "left",
          "surface",
          leftKey.point,
          hover(leftKey).transform.rotation,
        ),
        testAffordance(
          "right",
          "surface",
          rightKey.point,
          hover(rightKey).transform.rotation,
        ),
      ],
    };
    const tap = (
      side: AutoMovieHumanSide,
      pad: IAutoMovieMotionHumanHand.IFrame,
    ): AutoMovieMotionHumanFingerActs.IThumbTap => ({
      side,
      key: { type: "site", entity: screen.subject, site: side },
      hover: hover(pad),
      approach: 0.125,
      dwell: 0.0625,
      lift: 0.0625,
    });
    const leftTap: AutoMovieMotionHumanFingerActs.IThumbTap = tap(
      "left",
      left(rest),
    );
    const rightTap: AutoMovieMotionHumanFingerActs.IThumbTap = tap(
      "right",
      right(rest),
    );
    const text: AutoMovieMotionHumanFingerActs.IText = {
      taps: [leftTap, rightTap, leftTap],
      settle: 0.25,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanFingerActs.IText> =
      motionActionContext(body, text, { posture: REST, props: [screen] });
    function stationary(subject: string): IAutoMovieMotionHumanPropReader {
      return { ...context.prop(subject), restsThrough: (): boolean => true };
    }
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFingerActs.text(
      {
        ...context,
        prop: stationary,
      },
    ));

    assertDeepClose(namedEvents(motion), [
        ["tap1", 0.125],
        ["tap1Released", 0.1875],
        ["tap1Lifted", 0.25],
        ["tap2", 0.375],
        ["tap2Released", 0.4375],
        ["tap2Lifted", 0.5],
        ["tap3", 0.625],
        ["tap3Released", 0.6875],
        ["tap3Lifted", 0.75],
      ], "three serialized taps, their releases, and their lifts");
    assert.deepStrictEqual(motion.decisive, "tap3", "last key is decisive");
    assert.deepStrictEqual(cutStarts(motion), [
      "tap3Lifted",
      "tap3Lifted",
    ], "the last lift opens both cuts");
    const holds = motion.contacts.filter(
      (contact) => contact.support.kind === "prop",
    );
    assertDeepClose(holds.map((contact) => [
        contact.region,
        contact.support.kind === "prop" ? contact.support.subject : undefined,
        contact.start * motion.end,
        contact.end * motion.end,
      ]), [
        ["thumbPadLeft", "screen", 0.125, 0.1875],
        ["thumbPadLeft", "screen", 0.625, 0.6875],
        ["thumbPadRight", "screen", 0.375, 0.4375],
      ], "each thumb holds only its own screen keys");
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    for (const [time, frame, target] of [
      [0.65625, left, leftKey], [0.40625, right, rightKey],
      [0.15625, left, leftKey], [0.65625, left, leftKey],
    ] as const)
      assert.ok(vclose(frame(display(read(time, [], undefined, REST))).point, target.point, AutoMovieEngineFilmTolerance.SITE), `the thumb lies on its own authored screen key at ${time} s`);
    const returned: IAutoMoviePose = display(read(1, [], undefined, REST));
    assert.ok(vclose(left(returned).point, left(rest).point, 1e-9) &&
      vclose(right(returned).point, right(rest).point, 1e-9), "both thumbs return to their entry pose");
    const other: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanFingerActs.IText> =
      motionActionContext(body, text, {
        posture: REST,
        props: [screen],
        seed: "another",
      });
    assert.deepStrictEqual(requireMotionValue(AutoMovieMotionHumanFingerActs.text({ ...other, prop: stationary })), motion, "a different seed keeps both exact finger plans");
    const refusal: ReturnType<typeof AutoMovieMotionHumanFingerActs.text> = AutoMovieMotionHumanFingerActs.text(context);
    assert.ok(!refusal.success);
    assert.equal(refusal.errors[0]?.kind, "reach", "a screen without a stationary material window refuses");
    const invalidTiming: ReturnType<typeof AutoMovieMotionHumanFingerActs.text> =
      AutoMovieMotionHumanFingerActs.text({
        ...context,
        prop: stationary,
        params: {
          ...text,
          taps: [{ ...leftTap, approach: -leftTap.approach }, rightTap, leftTap],
        },
      });
    const timingFinding: ReturnType<typeof readMotionFinding> =
      readMotionFinding(invalidTiming);
    assert.deepStrictEqual(
      [timingFinding.kind, timingFinding.axis, invalidTiming.value],
      ["parameter", "phases[0].length", null],
    );
  }

  /** Check the hinge and edge named by the book template. */
  function verifyPageTurn(body: IAutoMovieMotionHumanBody): void {
    const book: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "book",
      requireArchetypeFixture(AutoMovieArchetypeBook.create()),
      { at: { x: -0.28, y: 1.02, z: 0.30 }, yaw: 0 },
    );
    const params: AutoMovieMotionHumanFingerActs.ITurnPage = {
      book: "book",
      side: "right",
      angle: 180,
      approach: 0.5,
      turn: 0.625,
      recover: 0.375,
    };
    const film: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "turn-page",
      performers: [{
        subject: "reader",
        body,
        at: REST.root,
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      props: [{
        ...book,
        tracks: [{ articulation: "hinge", start: 0, duration: 1.5, travel: (): number => 180 }],
      }],
      composition: AutoMovieMotionHumanChain.subject("reader").play({
        name: "turnPage",
        anchor: "turn-page",
        params,
        template: AutoMovieMotionHumanFingerActs.turnPage,
      }).node,
    });
    const { motion, context } = film.segments("reader")[0]!;
    assertDeepClose(namedEvents(motion), [
        ["pageHeld", 0.5],
        ["pageTurned", 1.125],
        ["gripClosed", 0.5],
        ["gripOpen", 1.125],
        ["drive", 0.5],
        ["driven", 1.125],
      ], "the page closes and releases at the authored boundaries");
    assert.ok(nclose(motion.end, 1.5, 1e-12) && motion.decisive === "pageTurned" &&
      motion.drives.length === 1 && motion.drives[0]!.prop === "book" &&
      motion.drives[0]!.articulation === "page" && motion.holds.length === 0, "the book keeps its new page while the hand recovers");
    assertDeepClose(motion.claims.map((claim) => [
        claim.entity,
        claim.site,
        claim.holder.effector,
        claim.start,
        claim.end,
      ]), [["book", "page-edge", "rightHand", 0.5, 1.125]], "the right hand claims the moving page edge through the swing");
    assert.deepStrictEqual(cutStarts(motion), ["pageTurned", "pageTurned"], "the finished swing opens both cuts");
    const state: ReturnType<AutoMovieMotionHumanPerformance["state"]> = film.state(
      "book",
    );
    for (const [time, angle] of [
      [1.375, 180],
      [0.8125, 90],
      [0.25, 0],
      [1.125, 180],
    ] as const) {
      const { page, hinge } = state(time);
      assert.ok(nclose(page ?? 0, angle, 1e-9) && nclose(hinge ?? 0, 180, 1e-9), `only the leaf turns at ${time} s`);
    }
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanFingerActs.turnPage({
          ...context,
          params: { ...params, angle: 181 },
        }),
    );
    assert.deepStrictEqual(refusal.axis, "mechanism", "a swing beyond the book hinge refuses");
  }

  /** A hover point independently placed at the thumb's entry frame. */
  function hover(pad: IAutoMovieMotionHumanHand.IFrame): IAutoMovieMotionFrameTargetWorld {
    return {
      type: "world",
      transform: {
        position: pad.point,
        rotation: AutoMovieEngineMath.rotationBetween(
          { x: 0, y: 1, z: 0 },
          AutoMovieEngineVector3.scale(pad.normal, -1),
        ),
      },
    };
  }

  /** The cuts' openings, in the stand and walk order. */
  function cutStarts(motion: IAutoMovieMotionHumanPrepared): readonly (string | number | undefined)[] {
    return [
      motion.interrupts.stand?.[0]?.window.start,
      motion.interrupts.walk?.[0]?.window.start,
    ];
  }

  /** Prepared events in their supplied order, with local seconds. */
  function namedEvents(motion: IAutoMovieMotionHumanPrepared): readonly (readonly [string, number])[] {
    return motion.events.map((event: IAutoMovieMotionEvent) => [
      event.name,
      event.time,
    ]);
  }

  const REST: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };

  /**
   * Plan keyed thumb taps and a page swing through the handling entry.
   *
   * Scenarios:
   * 1. The text alternates thumbs and repeats the first, with exact tap and
   *    release times. Each pad reaches its key during the dwell, reads in reverse
   *    order, and refuses a screen that cannot stay still.
   * 2. The page claims only the leaf edge. Grip and drive events share the
   *    authored boundaries, and the leaf stays turned while the hand recovers.
   *    The page hinge admits 180 degrees and rejects a greater angle.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the paired cues, held leaf and adjacent hinge refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Calls public FingerActs templates and reads the prepared plans, thumb targets, and the book's placed articulation.
   * @evidence contracts/development/testing.md#independent-expectations Derives the cue seconds from the authored phases, and the leaf's halfway angle and held stop from the 180-degree swing with an open cover.
   */
  test("Plan keyed thumb taps and a page swing through the handling entry", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    verifyText(body);
    verifyPageTurn(body);
  });
});

describe("handling finger regrasp plan", () => {
  /**
   * Plan a held cylinder's in-hand moves on the authored length.
   *
   * Scenarios:
   * 1. A shift to another grip and a small twist each end at `regrasped`, the
   *    decisive cue, at the authored 0.5 s. Both cuts open there, and one grip
   *    window on the right hand carries the cylinder through the move.
   * 2. Another seed keeps the cue and the grip window.
   * 3. A move that takes no time refuses on `duration` beside the admitted 0.5 s, and
   *    the free left hand refuses on `prop` beside the holding right hand.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the two moves, the cue, the window and each refusal beside its admitted value.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public FingerActs template and reads only its prepared plan.
   * @evidence contracts/development/testing.md#independent-expectations The cue second is the authored length, and the window spans the whole act.
   */
  test("Plan a held cylinder's in-hand moves on the authored length", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const cylinder: IAutoMovieMotionHumanProp = {
      subject: "cylinder",
      frame: { position: origin, rotation: AutoMovieEngineQuaternion.identity() },
      points: {},
      shapes: [
        {
          id: "wall",
          kind: "capsule",
          material: "solid",
          radius: 0.025,
          halfLength: 0.11,
          transform: {
            position: origin,
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
              x: 0, y: 0, z: 1,
            })(90),
          },
        },
      ],
      affordances: [
        testAffordance("near", "handle", origin, AutoMovieEngineQuaternion.identity(), {
          aperture: 0.05, radius: 0.025,
        }),
        testAffordance("far", "handle", { x: 0.04, y: 0, z: 0 }, AutoMovieEngineQuaternion.identity(), {
          aperture: 0.05,
        }),
      ],
    };
    const params: AutoMovieMotionHumanFingerActs.IRegrasp = {
      prop: cylinder.subject,
      side: "right",
      move: { type: "shift", site: { type: "site", site: "far" } },
      duration: 0.5,
    };
    const held = (
      seed: string,
    ): IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanFingerActs.IRegrasp> => {
      const attached: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanFingerActs.IRegrasp> =
        motionActionContext(body, params, {
          props: [cylinder],
          holds: { right: cylinder.subject },
          carried: {
            right: {
              position: { x: 0.015, y: 0.055, z: 0.02 },
              rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(25),
            },
          },
          seed,
        });
      return {
        ...attached,
        entry: { ...attached.entry, holdSites: { right: { site: "near", grip: "power" } } },
      };
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanFingerActs.IRegrasp> =
      held("regrasp");

    /** The cue, the cuts and the grip windows a plan states. */
    const summary = (plan: IAutoMovieMotionHumanPrepared) => ({
      events: namedEvents(plan),
      decisive: plan.decisive,
      cuts: [plan.interrupts.stand?.[0]?.window.start, plan.interrupts.walk?.[0]?.window.start],
      grips: plan.contacts
        .filter((contact) => contact.kind === "grip")
        .map((contact) => [
          contact.part,
          contact.support.kind === "prop" ? contact.support.subject : undefined,
          contact.start * plan.end,
          contact.end * plan.end,
          contact.inHand !== undefined,
        ]),
    });
    const shifted: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFingerActs.regrasp(context));
    const expected = {
      events: [["regrasped", 0.5]],
      decisive: "regrasped",
      cuts: ["regrasped", "regrasped"],
      grips: [["rightHand", "cylinder", 0, 0.5, true]],
    };
    assertDeepClose(summary(shifted), expected, "the shift closes its new grip at the authored length");
    const twisted: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFingerActs.regrasp({
      ...context,
      params: { ...params, move: { type: "twist", axis: "near", angle: 3 } },
    }));
    assertDeepClose(
      [namedEvents(twisted), twisted.decisive, twisted.holds.map(({ prop, side }) => [prop, side])],
      [[["regrasped", 0.5]], "regrasped", [["cylinder", "right"]]],
      "the twist ends at the same cue and keeps the hold",
    );
    assertDeepClose(summary(requireMotionValue(AutoMovieMotionHumanFingerActs.regrasp(held("another")))), expected, "another seed keeps the cue and the window");
    const instant: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanFingerActs.regrasp({ ...context, params: { ...params, duration: 0 } }),
    );
    assert.deepStrictEqual([instant.kind, instant.axis], ["parameter", "duration"], "a move that takes no time refuses");
    const free: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanFingerActs.regrasp({ ...context, params: { ...params, side: "left" } }),
    );
    assert.deepStrictEqual([free.kind, free.axis], ["affordance", "prop"], "the free hand refuses");
  });

  /** Prepared events in their supplied order, with local seconds. */
  function namedEvents(motion: IAutoMovieMotionHumanPrepared): readonly (readonly [string, number])[] {
    return motion.events.map((event: IAutoMovieMotionEvent) => [
      event.name,
      event.time,
    ]);
  }
});

describe("handling finger piece placement plan", () => {
  /**
   * Pin the landing and release of each already-held tabletop piece.
   *
   * Scenarios:
   * 1. A dealt card and a counted note keep their grip through a short dwell.
   * 2. A counted coin lands and releases together using its origin.
   * 3. Each piece meets the same static mark in shuffled reads. The free hand refuses.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the held pieces and the timing boundary.
   * @evidence contracts/development/testing.md#behavioral-verification Public templates and pose readers run on one prepared body and small props.
   * @evidence contracts/development/testing.md#independent-expectations The fixture supplies exact clock cues and an independent world-space bearing mark.
   */
  test("Pin the landing and release of each already-held tabletop piece", async () => {
    const body = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanPosture =
      motionActionContext(body, {}).entry.posture;
    const posture: IAutoMovieMotionHumanPosture = {
      ...standing,
      joints: {
        ...standing.joints,
        rightUpperArm: [35, 22, 0],
        rightLowerArm: [75, 0, 0],
      },
    };
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const opened: IAutoMoviePose = display(posture);
    const grip: IAutoMovieVector3 =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "grip")(opened)
        .point;
    const card: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "card",
      AutoMovieArchetypePlayingCard.create(),
      { at: grip, yaw: 0 },
    );
    const note: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "note",
      AutoMovieArchetypeBanknote.create(),
      { at: grip, yaw: 0 },
    );
    const coin: IAutoMovieMotionHumanProp = {
      subject: "coin",
      frame: { position: grip, rotation: AutoMovieEngineQuaternion.identity() },
      points: {},
    };
    const target: IAutoMovieMotionFrameTargetWorld = {
      type: "world",
      transform: {
        position: { ...grip, z: grip.z + 0.025 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    };
    const wrist: ReturnType<typeof body.poseResolution.prepareBones> =
      body.poseResolution.prepareBones(["rightHand"]);

    /** Read the displayed hand frame that carries the piece through release. */
    function hand(pose: IAutoMoviePose): IAutoMovieRigidTransform {
      const bone: IAutoMovieResolvedBone =
        wrist.map(pose)[AutoMovieEngineBoneIndex.rightHand]!;
      return { position: bone.worldPosition, rotation: bone.worldRotation };
    }

    const { countMoney, dealCard } = AutoMovieMotionHumanFingerActs;
    for (const [piece, bearing, template, landed, released, hold, release] of [
      [card, "base", dealCard, "cardLanded", "cardDealt", 0.125, 0.625],
      [note, "base", countMoney, "pieceLanded", "pieceCounted", 0.125, 0.625],
      [coin, undefined, countMoney, "pieceLanded", "pieceCounted", 0, 0.5],
    ] as const) {
      const params: AutoMovieMotionHumanFingerActs.IPiecePlacement = {
        piece: piece.subject,
        side: "right",
        ...(bearing === undefined ? {} : { bearing }),
        target,
        approach: 0.5,
        hold,
        recover: 0.375,
      };
      const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanFingerActs.IPiecePlacement> =
        motionActionContext(body, params, {
          posture,
          props: [piece],
          holds: { right: piece.subject },
        });
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(
        template(context),
      );
      assert.deepStrictEqual(plan.events.map(({ name }) => name), [landed, released], piece.subject + " cues");
      assert.deepStrictEqual(plan.decisive, released, piece.subject + " decisive cue");
      assert.ok(nclose(plan.events[0]!.time, 0.5, 1e-12) &&
          nclose(plan.events[1]!.time, release, 1e-12) &&
          plan.interrupts.stand?.[0]?.window.start === released &&
          plan.interrupts.walk?.[0]?.window.start === released, piece.subject + " keeps authored event seconds and cuts");
      assert.ok(plan.holds.length === 0 && plan.contacts.some((contact) =>
          contact.kind === "grip" &&
          contact.part === "rightHand" &&
          contact.support.kind === "prop" &&
          contact.support.subject === piece.subject &&
          nclose(contact.start, 0, 1e-12) &&
          nclose(contact.end * plan.end, release, 1e-12),
        ), piece.subject + " stays in the placing grip up to release");
      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
      const local: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareRelative(
        hand(context.entry.pose),
      )(piece.frame);
      for (const time of [release, 0.5, release]) {
        const pose: IAutoMoviePose = display(read(time, [], undefined, posture));
        const site: IAutoMovieRigidTransform =
          AutoMovieEngineRigidTransform.prepareCompose(hand(pose))(local);
        assert.ok(vclose(
            site.position,
            target.transform.position,
            AutoMovieEngineFilmTolerance.SITE,
          ), piece.subject + " bears at its mark at " + time + " s");
      }
      const refusal: ReturnType<typeof template> = template({
        ...context,
        params: { ...params, side: "left" },
      });
      assert.equal(refusal.success, false);
      assert.deepStrictEqual(
        [refusal.errors[0]?.kind, refusal.errors[0]?.path],
        ["affordance", "prop"],
        piece.subject + " refuses a free hand",
      );
    }
  });
});
