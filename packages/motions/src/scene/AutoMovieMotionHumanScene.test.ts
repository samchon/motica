import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeBox,
  AutoMovieArchetypeDog,
  AutoMovieArchetypeServingTray,
} from "@automovie/archetypes";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanScene,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanScene,
} from "../index";
import { pickUpBottle } from "../internal/test/motions/authoring/pickUpBottle";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("AutoMovieMotionHumanScene recipes", () => {
  test("rejects conflicting prop cues before appending either action", (): void => {
    const actor: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("presenter");
    const display: IAutoMovieMotionHumanScene.IPropCueResponse["display"] = {
      prop: "card",
      hand: "right",
      pose: { position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      approach: 0.5,
      hold: 1,
      recover: 0.5,
    };
    const same: ReturnType<typeof AutoMovieMotionHumanScene.propCueResponse> =
      AutoMovieMotionHumanScene.propCueResponse(actor, actor, {
        display, anchor: "show", response: { type: "fall" },
      });
    assert.ok(!same.success);
    assert.equal(same.value, null);
    assert.equal(same.errors[0]!.kind, "participant");
    assert.equal(same.errors[0]!.axis, "responding");
    assert.equal(same.errors[0]!.value, "presenter");
    const ride: IAutoMovieMotionHumanScene.IMountedPropDisplay["ride"] = {
      on: "cart", duration: 2, hands: { right: "rail" },
    };
    const mounted: ReturnType<typeof AutoMovieMotionHumanScene.mountedPropDisplay<AutoMovieMotionHumanChain>> =
      AutoMovieMotionHumanScene.mountedPropDisplay(actor, { display, ride });
    assert.ok(!mounted.success);
    assert.equal(mounted.value, null);
    assert.equal(mounted.errors[0]!.kind, "affordance");
    assert.equal(mounted.errors[0]!.axis, "ride.hands.right");
    assert.equal(mounted.errors[0]!.value, "rail");
    const joined: ReturnType<typeof AutoMovieMotionHumanScene.propCueResponse> =
      AutoMovieMotionHumanScene.propCueResponse(actor, AutoMovieMotionHumanChain.subject("partner"), {
        display, anchor: "show", response: { type: "fall" },
      });
    assert.ok(joined.success);
    assert.equal(joined.value.type, "parallel");
    assert.equal(joined.value.parts.length, 2);
    const seated: AutoMovieMotionHumanChain = requireMotionValue(
      AutoMovieMotionHumanScene.mountedPropDisplay(actor, {
        display, ride: { ...ride, hands: { left: "rail" } },
      }),
    );
    assert.equal(seated.subject, actor.subject);
  });

  const CLOCK_ERROR: number = 1e-9;

  const GRIP_ERROR: number = 1e-6;

  const EARLY: number = 0.2;

  const SETTLED: number = 0.5;

  const TAPE: number = 0.7;

  const OFFSET: number = 0.05;

  const GROUND: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  const TRAINED: IAutoMovieMotionHumanPerformer["proficiency"] = {
    type: "level",
    level: "trained",
  };

  const LIVE_CUE: IAutoMovieMotionHumanScene.ICue = {
    of: "speaker-stance",
    event: "settled",
    offset: OFFSET,
  };

  const INTERRUPT_CUE: IAutoMovieMotionHumanScene.ICue = {
    of: "tape",
    event: "interrupt",
  };

  const RECORDED_CUE: IAutoMovieMotionHumanScene.ICue = {
    of: "tape",
    event: "line",
    offset: OFFSET,
  };

  /** Keep the speaker's pose and ground support after the tape interrupts. */
  function holdSpeakerStance(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "held", length: 1, fixed: true, event: false }],
    }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [],
    }));
  }

  function checkResponse(
    take: AutoMovieMotionHumanPerformance,
    body: IAutoMovieMotionHumanBody,
    start: number,
    names: readonly string[],
  ): void {
    const actions: readonly IAutoMovieMotionHumanSegment[] =
      take.segments("listener");
    assert.deepStrictEqual(actions.map(({ name }) => name), [...names], "the response uses only its authored acts");
    const answer: IAutoMovieMotionHumanSegment = actions[0]!;
    const readStart = { of: "answer", event: "start" };
    assert.ok(nclose(answer.entryTime, start, CLOCK_ERROR) &&
        nclose(requireMotionValue(take.time(readStart)), start, CLOCK_ERROR), "the response starts on the cue and offset");
    assert.deepStrictEqual(answer.context.entry.holds.left, "parcel", "the response keeps the parcel in the left hand");
    assert.deepStrictEqual(answer.motion.contacts
        .filter(({ part, kind, support }) =>
          (part === "leftFoot" || part === "rightFoot") &&
          kind === "plant" && support.kind === "ground",
        )
        .map(({ part }) => part)
        .sort((left, right): number => (left < right ? -1 : left > right ? 1 : 0)), ["leftFoot", "rightFoot"], "both feet stay planted on the ground during the response");
    if (answer.name === "look") {
      const gaze: number = requireHumanValidation(take.time({ of: "answer", event: "gazeOn" }));
      assert.ok(start < gaze && gaze < answer.end, "gaze follows the response's cue and precedes its end");
    }
    const gesture: IAutoMovieMotionHumanSegment | undefined = actions[1];
    if (gesture !== undefined)
      assert.ok(nclose(gesture.entryTime, answer.end, CLOCK_ERROR), "the nod follows the look");

    const bones: ReturnType<AutoMovieMotionHumanPerformance["bones"]> =
      take.bones("listener");
    const readParcel: ReturnType<AutoMovieMotionHumanPerformance["prop"]> =
      take.prop("parcel");
    const grip: ReturnType<typeof AutoMovieMotionHumanObject.prepareGrip> =
      AutoMovieMotionHumanObject.prepareGrip(body, { side: "left" });
    function relative(time: number): IAutoMovieVector3 {
      return AutoMovieEngineRigidTransform.prepareRelative(grip(bones(time)))(
        readParcel(time),
      ).position;
    }
    const before: IAutoMovieVector3 = relative(0);
    const middle: number = (start + answer.end) / 2;
    for (const second of [answer.end, middle, start, middle])
      assert.ok(vclose(relative(second), before, GRIP_ERROR), `the prop retains its grip-relative position at ${second} s`);
    assert.ok(nclose(requireMotionValue(take.time(readStart)), start, CLOCK_ERROR), "reverse-seeking does not change the cue");
  }

  /**
   * Pin the standing listener's authored answer to the cue that plays.
   *
   * Scenarios:
   *
   * 1. A full stance invites a look from the listener. The same event survives
   *    an exact cut and invites a look followed by a nod.
   * 2. A replacement stand synced to an earlier tape mark abandons the event.
   *    The tape's later line can still start an authored still response with
   *    planted feet and retained custody.
   * 3. Timing queries and held poses replay when read in reverse order.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the cue choices, exact and early cut outcomes and retained prop.
   * @evidence contracts/development/testing.md#behavioral-verification Plays the public response recipe against an actual stand action or an authored cue track. Reads the placed segments, entered hand custody, ground support and prop frame.
   * @evidence contracts/development/testing.md#independent-expectations The one-second stand settles at its fixed half-second split. The replacement starts at the tape's 0.2 s mark and ends the first stand there. The line is authored at 0.7 s. The offset adds 0.05 s and a held rigid prop keeps its position relative to the displayed grip.
   */
  test("Pin the standing listener's authored answer to the cue that plays", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const cast: readonly IAutoMovieMotionHumanPerformer[] = [
      {
        subject: "speaker",
        body,
        at: { x: 0.25, y: 0, z: 2 },
        yaw: 180,
        proficiency: TRAINED,
      },
      { subject: "listener", body, at: GROUND, yaw: 0, proficiency: TRAINED },
    ];
    const parcel: IAutoMovieMotionHumanProp = {
      ...AutoMovieMotionHumanObject.prop(
        "parcel",
        requireArchetypeFixture(AutoMovieArchetypeBox.create({
          width: 0.43,
          height: 0.33,
          depth: 0.36,
          sideHandles: true,
        })),
        { at: { x: 0.33, y: 0.9, z: 0.21 }, yaw: 0 },
      ),
      held: { subject: "listener", side: "left", site: "left" },
    };
    const stand: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
      "speaker",
    ).play({
      name: "stand",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 1, sway: 0 },
      anchor: LIVE_CUE.of,
    });
    const early: AutoMovieMotionHumanChain = stand
      .play({
        name: "stand",
        template: holdSpeakerStance,
        params: {},
        anchor: "speaker-replacement",
      })
      .sync(INTERRUPT_CUE);
    const exact: AutoMovieMotionHumanChain = stand.until({
      type: "event",
      event: LIVE_CUE.event!,
    });

    function stage(
      speaker: AutoMovieMotionHumanChain,
      cue: IAutoMovieMotionHumanScene.ICue,
      response: IAutoMovieMotionHumanScene.IAddressResponse,
    ): AutoMovieMotionHumanPerformance {
      const listener: AutoMovieMotionHumanChain = AutoMovieMotionHumanScene.respond(
        AutoMovieMotionHumanChain.subject("listener"),
        { speaker: "speaker", cue, response },
        "answer",
      );
      return new AutoMovieMotionHumanPerformance({
        seed: "an original cue in the station office",
        performers: [...cast],
        props: [parcel],
        cues: {
          tape: [
            { name: "interrupt", time: EARLY },
            { name: "line", time: TAPE },
          ],
        },
        composition: { type: "parallel", parts: [speaker.node, listener.node] },
      });
    }

    const look: AutoMovieMotionHumanPerformance = stage(stand, LIVE_CUE, {
      type: "look",
    });
    const nod: AutoMovieMotionHumanPerformance = stage(exact, LIVE_CUE, {
      type: "acknowledge",
    });
    const still: AutoMovieMotionHumanPerformance = stage(early, RECORDED_CUE, {
      type: "still",
      hold: 0.4,
    });
    checkResponse(look, body, SETTLED + OFFSET, ["look"]);
    checkResponse(nod, body, SETTLED + OFFSET, ["look", "gesture"]);
    checkResponse(still, body, TAPE + OFFSET, ["stand"]);
    assert.ok(nclose(requireHumanValidation(nod.time({ of: LIVE_CUE.of, event: "end" })), SETTLED, CLOCK_ERROR) &&
        nclose(requireMotionValue(nod.time(LIVE_CUE)), SETTLED + OFFSET, CLOCK_ERROR), "the exact boundary keeps the decisive cue");
    assert.ok(nclose(requireHumanValidation(still.time({ of: LIVE_CUE.of, event: "end" })), EARLY, CLOCK_ERROR) &&
        nclose(
          requireHumanValidation(still.time({ of: "speaker-replacement", event: "start" })),
          EARLY,
          CLOCK_ERROR,
        ) &&
        nclose(requireMotionValue(still.time(RECORDED_CUE)), TAPE + OFFSET, CLOCK_ERROR), "the replacement stops the first stand before the recorded line");
    const refused = stage(early, LIVE_CUE, { type: "still", hold: 0.4 }).errors[0];
    assert.ok(refused?.performer === "listener" &&
        refused.act === "stand" &&
        refused.kind === "parameter" &&
        refused.axis === "event" &&
        refused.value === "settled" &&
        refused.feasible?.kind === "alternatives" &&
        !refused.feasible.values.includes("settled") &&
        refused.reason.includes("never played"), "an abandoned action event cannot start the response recipe");
  });

  /**
   * Pin the household recipe's disposal and the next act's free hand.
   *
   * Scenarios:
   *
   * 1. Take a staged kitchen vessel and move it to a world mark. The hand
   *    keeps it through the approach, then releases it for the next action.
   * 2. A named receptacle without the requested socket refuses the alternate
   *    destination.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the placement event, the subsequent custody and the missing destination case.
   * @evidence contracts/development/testing.md#behavioral-verification Plays the public household recipe on a stored body and a reachable rigid vessel. Reads its played cues, the outgoing hand and the displayed prop.
   * @evidence contracts/development/testing.md#independent-expectations The prop's origin must reach the authored mark within the public 10 mm placement bound, remain there after release, and the hand finishes opening 0.2 s after placement.
   */
  test("Pin the household recipe's disposal and the next act's free hand", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const mover: IAutoMovieMotionHumanPerformer = {
      subject: "mover",
      body,
      at: GROUND,
      yaw: 0,
      proficiency: TRAINED,
    };
    const chain: AutoMovieMotionHumanChain =
      AutoMovieMotionHumanChain.subject(mover.subject);
    const seed: string = "station-office cleanup";
    const neutral: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed,
        performers: [mover],
        composition: chain.node,
      });
    const shoulder: IAutoMovieVector3 =
      neutral.bones(mover.subject)(0)[AutoMovieEngineBoneIndex.rightUpperArm]!
        .worldPosition;
    const { bottle: mug } = pickUpBottle(body, shoulder, 0.035, "mug", "handle");
    const mark: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      mug.frame.position,
      { x: 0.08, y: 0, z: -0.04 },
    );
    const tray: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "tray",
      requireArchetypeFixture(AutoMovieArchetypeServingTray.create()),
      { at: mark, yaw: 0, fixed: true },
    );

    function stage(
      deposit: IAutoMovieMotionHumanScene.IDeposit,
      props: IAutoMovieMotionHumanProp[],
    ): AutoMovieMotionHumanPerformance {
      const episode: AutoMovieMotionHumanChain = AutoMovieMotionHumanScene.clearMug(
        chain,
        { mug: mug.subject, handle: "handle", deposit },
        "put-away",
      ).play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 0.35, sway: 0 },
      });
      return new AutoMovieMotionHumanPerformance({
        seed,
        performers: [mover],
        props,
        composition: episode.node,
      });
    }

    const take: AutoMovieMotionHumanPerformance = stage(
      { type: "mark", to: mark },
      [mug],
    );
    const actions: readonly IAutoMovieMotionHumanSegment[] =
      take.segments(mover.subject);
    assert.deepStrictEqual(actions.map(({ name }) => name), ["pickUp", "putDown", "stand"], "the same episode picks up, deposits and continues");
    const placed: number = requireHumanValidation(take.time({ of: "put-away", event: "placed" }));
    const release: number = requireHumanValidation(take.time({ of: "put-away", event: "release" }));
    const putDown: IAutoMovieMotionHumanSegment = actions[1]!;
    const stand: IAutoMovieMotionHumanSegment = actions[2]!;
    assert.ok(putDown.context.entry.holds.right === mug.subject &&
        stand.context.entry.holds.right === undefined &&
        nclose(release - placed, 0.2, CLOCK_ERROR) &&
        release < stand.entryTime, "the carrying hand enters the deposit and is free after release");
    const readMug: ReturnType<AutoMovieMotionHumanPerformance["prop"]> =
      take.prop(mug.subject);
    assert.ok(vclose(readMug(0).position, mug.frame.position, GRIP_ERROR), "the vessel starts at its staged point");
    for (const time of [take.end, placed, release])
      assert.ok(AutoMovieEngineVector3.distance(readMug(time).position, mark) <= 0.01, `the vessel rests within 10 mm of the mark at ${time} s`);

    const missing = stage(
      {
        type: "receptacle",
        onto: { prop: tray.subject, point: "mugSocket" },
      },
      [mug, tray],
    ).errors[0];
    assert.ok(missing?.kind === "affordance" &&
        missing.axis === "onto" &&
        missing.value === "tray.mugSocket", "a receptacle cannot receive the vessel without its named socket");
  });

  /**
   * Pin the planted look and travelling glance to the same authored cue.
   *
   * Scenarios:
   *
   * 1. A planted look emits a gaze event when cued.
   * 2. A walking glance layers the head on gait without taking its footfalls.
   * 3. A willed look directly behind the performer refuses without a stimulus.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names both body choices and the rear-target refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Places the public look-back recipe and inspects the base action and head overlay on the film clock.
   * @evidence contracts/development/testing.md#independent-expectations The cue adds its stated offset. The eyes find the target and the gait independently keeps its footfalls. Directly behind is outside the sixty-degree willed field.
   */
  test("Pin the planted look and travelling glance to the same authored cue", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const subject: string = "traveller";
    const chain: AutoMovieMotionHumanChain =
      AutoMovieMotionHumanChain.subject(subject);
    const target: IAutoMovieMotionTarget = {
      kind: "point",
      at: { x: 1.2, y: 1.6, z: 3.2 },
      frame: "world",
    };
    function stage(
      look: IAutoMovieMotionHumanScene.ILookBack,
    ): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "the station platform",
        performers: [{ subject, body, at: GROUND, yaw: 0, proficiency: TRAINED }],
        cues: { tape: [{ name: "line", time: TAPE }] },
        composition: AutoMovieMotionHumanScene.lookBack(
          chain,
          look,
          RECORDED_CUE,
        ).node,
      });
    }
    const planted: AutoMovieMotionHumanPerformance = stage({
      type: "planted",
      target,
      cue: "signal",
      hold: 0.8,
    });
    const glance: AutoMovieMotionHumanPerformance = stage({
      type: "glance",
      target,
      cue: "signal",
      hold: 0.8,
      travel: { kind: "walk", params: { to: { x: 0, y: 0, z: 2 } } },
    });
    const still: IAutoMovieMotionHumanSegment = planted.segments(subject)[0]!;
    const travel: IAutoMovieMotionHumanSegment = glance.segments(subject)[0]!;
    const gaze: IAutoMovieMotionHumanSegment = glance.overlays(subject)[0]!;
    for (const act of [still, travel, gaze])
      assert.ok(nclose(act.entryTime, TAPE + OFFSET, CLOCK_ERROR), `${act.name} starts on the recorded cue`);
    assert.deepStrictEqual([still.name, travel.name, gaze.name], ["look", "walk", "look"], "the gait carries the head look");
    assert.ok([still, gaze].every((act) =>
        act.motion.events.some(({ name }) => name === "gazeOn"),
      ) &&
        travel.motion.events.some(({ name }) => name.includes("HeelStrike")), "the two looks publish gaze and walking retains its heel strikes");
    const refused = stage({
      type: "planted",
      target: { kind: "point", at: { x: 0, y: 1.6, z: -2 }, frame: "world" },
    }).errors[0];
    assert.ok(refused?.kind === "parameter" && refused.axis === "yaw", "a willed look straight behind needs a stimulus");
  });

  /**
   * Pin the canine partner recipe's cue and its fitted lead requirement.
   *
   * Scenarios:
   *
   * 1. The handler approaches the stock dog's fitted lead at the tape cue.
   * 2. The same beat refuses a bare dog with the site absent.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the approach-only choice and missing tack.
   * @evidence contracts/development/testing.md#behavioral-verification Plays the recipe with fitted and bare instances of the stock dog.
   * @evidence contracts/development/testing.md#independent-expectations The tape mark and offset determine the approach start. The dog producer declares a lead only when the collar is fitted.
   */
  test("Pin the canine partner recipe's cue and its fitted lead requirement", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const subject: string = "handler";
    function stage(fitted: boolean): AutoMovieMotionHumanPerformance {
      const created =
        AutoMovieArchetypeDog.create({
          mass: 22,
          cohort: "pet",
          ...(fitted
            ? {
                collar: {
                  width: 0.02,
                  thickness: 0.003,
                  leadLength: 0.6,
                  leadRadius: 0.004,
                },
              }
            : {}),
        });
      if (!created.success)
        assert.fail(created.errors.map(({ reason }): string => reason).join("\n"));
      const model = created.value;
      return new AutoMovieMotionHumanPerformance({
        seed: "the station office dog",
        performers: [{ subject, body, at: GROUND, yaw: 0, proficiency: TRAINED }],
        props: [
          AutoMovieMotionHumanObject.prop("dog", model, {
            at: { x: 0, y: 0, z: 2.5 },
            yaw: 180,
            fixed: true,
          }),
        ],
        cues: { tape: [{ name: "line", time: TAPE }] },
        composition: AutoMovieMotionHumanScene.dogPartner(
          AutoMovieMotionHumanChain.subject(subject),
          { dog: "dog", cue: RECORDED_CUE, site: "lead", touch: false },
        ).node,
      });
    }
    const take: AutoMovieMotionHumanPerformance = stage(true);
    const actions: readonly IAutoMovieMotionHumanSegment[] = take.segments(
      subject,
    );
    assert.deepStrictEqual(actions.map(({ name }) => name), ["approach"], "the approach-only outcome has one action");
    const approach: IAutoMovieMotionHumanSegment = actions[0]!;
    assert.ok(nclose(approach.entryTime, TAPE + OFFSET, CLOCK_ERROR) &&
        approach.motion.decisive === "arrive" &&
        approach.motion.events.some(({ name }) => name === "arrive"), "the approach starts on cue and publishes its arrival");
    const refused = stage(false).errors[0];
    assert.ok(refused?.kind === "affordance" &&
        refused.axis === "target" &&
        refused.value === "dog.lead", "a bare dog refuses the absent lead");
  });
});
