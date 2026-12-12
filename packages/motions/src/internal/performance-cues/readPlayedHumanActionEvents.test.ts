import assert from "node:assert/strict";
import { test, describe } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanSegment, IAutoMovieHumanoidSurfaces, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanContactWindow, IAutoMovieMotionHumanLayer, IAutoMovieMotionHumanObject, IAutoMovieMotionHumanPerformer, IAutoMovieMotionHumanProp, IAutoMovieMotionHumanSeated, IAutoMovieQuaternion, IAutoMovieResult, IAutoMovieScheduleCue, IAutoMovieScheduleEntry, IAutoMovieVector3 } from "@automovie/interface";

import { requireArchetypeFixture } from "../test/requireArchetypeFixture";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";

import { readPlayedHumanActionEvents } from "./readPlayedHumanActionEvents";

import { AutoMovieArchetypeSeat } from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanSecondary,
} from "../../index";
import {
  findAbandonedHumanActionEvent,
} from "./findAbandonedHumanActionEvent";
import {
  readHumanLayerAction,
} from "./readHumanLayerAction";
import type { IHumanActionEventPlacement } from "./IHumanActionEventPlacement";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { nclose, qclose, vclose } from "@automovie/config";
import { requireMotionValue } from "../test/motions/requireMotionValue";
async function segment(): Promise<IAutoMovieMotionHumanSegment> {
  const { state } = await standingPerformanceState();
  const template: IAutoMovieMotionHumanSegment = state.people[0]!.segments[0]!;
  return {
    ...template,
    offset: 0,
    entryTime: 1,
    motion: {
      ...template.motion,
      events: [
        { name: "early", time: 0.5 },
        { name: "entry", time: 1 },
        { name: "middle", time: 1.5 },
        { name: "cut", time: 2 },
        { name: "late", time: 2.5 },
      ],
    },
  };
}

test("plays the planned events from the entry through the end, both included", async () => {
  assert.deepEqual(readPlayedHumanActionEvents(await segment(), 2), [
    { name: "entry", time: 1 },
    { name: "middle", time: 1.5 },
    { name: "cut", time: 2 },
  ]);
});

test("reads recorded events in place of the plan", async () => {
  assert.deepEqual(
    readPlayedHumanActionEvents(await segment(), 3, [
      { name: "x", time: 0 },
      { name: "y", time: 2.75 },
    ]),
    [{ name: "y", time: 2.75 }],
  );
});

/**
 * Action cues, partner syncs and layer windows use the seated contact played
 * on the film clock. An authored cue track keeps its own second (#4315).
 *
 * Scenarios:
 *
 * 1. A full lowering reaches the chair and cues the partner and head layer.
 *    The expected end adds the fixed hold to the paced descent.
 * 2. A thirty-percent cut ends the sit before the chair bears weight. The
 *    independent cue places the partner and layer through standing recovery.
 * 3. A cut at seat contact keeps that event and abandons the later seated cue.
 *    Refusals identify abandoned events. Repeated events index played ones first.
 * 4. A standing lead-in and slower lowering shift contact and its dependent
 *    cues. Reverse seeks preserve the displayed pose and cue seconds.
 */
describe("readPlayedHumanActionEvents seat contact", () => {
  interface IName {
    of: string;
    event: string;
  }

  interface ISeatCase {
    label: string;
    lead: number;
    pace: number;
    cut: "none" | "early" | "contact";
  }

  interface IReading {
    second: number;
    seat: IAutoMovieVector3;
    head: IAutoMovieQuaternion;
  }

  const CLOCK: number = 2e-9;

  const EARLY: number = 0.3;

  const HOLD: number = 0.5;

  const SEAT: IName = { of: "sit", event: "seatContact" };

  const TAPE: IName = { of: "recorded-cue", event: SEAT.event };

  function verifyCopies(
    original: IAutoMovieMotionHumanSegment,
    end: number,
    placements: readonly IHumanActionEventPlacement[],
  ): void {
    const copied: IAutoMovieMotionHumanSegment = { ...original };
    const restored: IAutoMovieMotionHumanSegment = Object.fromEntries(
      Object.entries(original),
    ) as IAutoMovieMotionHumanSegment;
    const remounted: IAutoMovieMotionHumanSegment = {
      ...copied,
      end,
      motion: {
        ...copied.motion,
        events: [{ name: "entry-control", time: 0 }],
      },
    };
    const movedOrigin: IAutoMovieMotionHumanSegment = {
      ...copied,
      offset: copied.offset + 0.05,
    };
    const first: IAutoMovieMotionHumanLayer.IAction =
      readHumanLayerAction(copied, placements);
    const next: IAutoMovieMotionHumanLayer.IAction =
      readHumanLayerAction(copied, placements);
    assert.ok(nclose(first.end, end, CLOCK) &&
        first.events !== next.events &&
        first.events[0] !== next.events[0] &&
        first.events[1]?.name === "seatContact" &&
        nclose(first.events[1].time, end, CLOCK), "a genuine shallow copy preserves the exact cut and owns fresh events");
    assert.deepStrictEqual(readHumanLayerAction(restored, placements).events.map(
        (event: IAutoMovieScheduleCue): string => event.name,
      ), ["commit", "seatContact"], "a reconstructed action can use its own film bounds and plan");
    assert.deepStrictEqual(readHumanLayerAction(remounted, placements).events.map(
        (event: IAutoMovieScheduleCue): string => event.name,
      ), ["entry-control"], "a replacement plan cannot reuse another plan's scheduled events");
    const repeated: IAutoMovieMotionHumanSegment = {
      ...remounted,
      motion: {
        ...copied.motion,
        events: [
          { name: "step", time: 0 },
          { name: "step", time: copied.motion.end },
        ],
      },
    };
    const lost: IAutoMovieScheduleCue | undefined =
      findAbandonedHumanActionEvent(repeated, end, "step", 1);
    assert.ok(readPlayedHumanActionEvents(repeated, end).length === 1 &&
        findAbandonedHumanActionEvent(repeated, end, "step", 0) ===
          undefined &&
        lost !== undefined &&
        nclose(lost.time, repeated.offset + repeated.motion.end, CLOCK) &&
        findAbandonedHumanActionEvent(repeated, end, "step", 2) ===
          undefined &&
        findAbandonedHumanActionEvent(repeated, end, "seated", 0) ===
          undefined, "a repeated event counts played occurrences before abandoned ones");
    assert.deepStrictEqual(readHumanLayerAction(movedOrigin, placements).events.length, 0, "a replaced time origin cannot borrow the prior placement clock");
  }

  function seatPoint(
    body: IAutoMovieMotionHumanBody,
    performance: AutoMovieMotionHumanPerformance,
    second: number,
  ): IAutoMovieVector3 {
    const socket: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets.seat;
    return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      socket,
    )(performance.bones("actor")(second)[AutoMovieEngineBoneIndex[socket.bone]]!);
  }

  function headRotation(
    performance: AutoMovieMotionHumanPerformance,
    second: number,
  ): IAutoMovieQuaternion {
    return performance.bones("partner")(second)[AutoMovieEngineBoneIndex.head]!
      .worldRotation;
  }

  function unplayed(result: IAutoMovieResult<number, IAutoMovieMotionError, null>, name: string): boolean {
    return !result.success && result.value === null &&
      result.errors.some((error) => abandoned(error, name));
  }

  function abandoned(
    error: IAutoMovieMotionError,
    name: string,
  ): boolean {
    return error.axis === "event" &&
      error.value === name &&
      error.feasible?.kind === "alternatives" &&
      !error.feasible.values.includes(name) &&
      error.reason.includes(`before its planned ${name}`);
  }

  test("cues partners and layers from the seat contact played on the film clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const height: number =
      body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius;
    const chair =
      requireArchetypeFixture(AutoMovieArchetypeSeat.create(
        {
          kind: "office",
          seatHeight: height,
          seatWidth: 0.5,
          seatDepth: 0.485,
          armHeight: 0.2,
        },
        31,
      ));
    const placement: IAutoMovieMotionHumanObject.IPlacement = {
      at: { x: 0, y: 0, z: -chair.affordance("seat").frame.translation.z },
      yaw: 0,
      fixed: true,
    };
    const seat: IAutoMovieMotionHumanSeated.ISeat =
      requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(chair, "seat", "chair"))(placement);
    const staged: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "chair",
      chair,
      placement,
    );
    const performers: readonly IAutoMovieMotionHumanPerformer[] = [
      {
        subject: "actor",
        body,
        at: { x: 0, y: 0, z: 0.13 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
      {
        subject: "partner",
        body,
        at: { x: 2, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
    ];

    // The independent cue intentionally falls after the early cut.
    const tapeSecond: number = 1.23;
    let captured: readonly IAutoMovieMotionHumanLayer.IAction[] = [];
    const empty: IAutoMovieMotionHumanLayer = requireMotionValue(
      AutoMovieMotionHumanSecondary.affect([]),
    );
    const observe: IAutoMovieMotionHumanLayer = {
      name: "observe-seated-action",
      prepare(context, window) {
        captured = context.actions();
        return empty.prepare(context, window);
      },
    };

    function stage(
      scene: ISeatCase,
      rejected?: "sync" | "layer",
    ): AutoMovieMotionHumanPerformance {
      let actor: AutoMovieMotionHumanChain =
        AutoMovieMotionHumanChain.subject("actor");
      if (scene.lead !== 0)
        actor = actor.play({
          name: "stand",
          template: AutoMovieMotionHumanEveryday.stand,
          params: { hold: scene.lead, sway: 0 },
          anchor: "lead",
        });
      actor = actor.play({
        name: "sit",
        anchor: "sit",
        template: AutoMovieMotionHumanEveryday.sit,
        params: { seat, hold: HOLD, manner: { pace: scene.pace, variation: 0 } },
      });
      if (scene.cut === "early")
        actor = actor
          .until({ type: "share", ratio: EARLY })
          .play({
            name: "stand",
            template: AutoMovieMotionHumanEveryday.stand,
            params: { hold: 0.4, sway: 0 },
            anchor: "recovery",
          });
      else if (scene.cut === "contact")
        actor = actor.until({ type: "event", event: "seatContact" });
      const timing: IName = scene.cut === "early" ? TAPE : SEAT;
      const response: IName = rejected === "sync" ? SEAT : timing;
      const head: IName = rejected === "layer" ? SEAT : timing;
      const partner: AutoMovieMotionHumanChain =
        AutoMovieMotionHumanChain.subject("partner")
          .play({
            name: "stand",
            template: AutoMovieMotionHumanEveryday.stand,
            params: { hold: 0.4, sway: 0 },
            anchor: "response",
          })
          .sync(response);
      return new AutoMovieMotionHumanPerformance({
        seed: "seat playback qualification",
        performers: [...performers],
        props: [staged],
        composition: { type: "parallel", parts: [actor.node, partner.node] },
        layers: {
          actor: [
            {
              layer: observe,
              start: scene.lead + 0.1,
              end: scene.lead + 0.65,
              fade: 0,
            },
          ],
          partner: [
            {
              layer: (window: IAutoMovieMotionHumanLayer.IWindow): IAutoMovieMotionHumanLayer =>
                requireMotionValue(
                  AutoMovieMotionHumanSecondary.affect([
                    { kind: "cough", time: window.start, amplitude: 2 },
                  ]),
                ),
              start: head,
              end: { ...head, offset: 0.3 },
              fade: 0,
              anchor: "head-layer",
            },
          ],
        },
        cues: { [TAPE.of]: [{ name: TAPE.event, time: tapeSecond }] },
      });
    }

    const full: ISeatCase = { label: "full", lead: 0, pace: 1, cut: "none" };
    const early: ISeatCase = { label: "early", lead: 0, pace: 1, cut: "early" };
    const exact: ISeatCase = {
      label: "contact",
      lead: 0,
      pace: 1,
      cut: "contact",
    };
    const retimed: ISeatCase = {
      label: "retimed",
      lead: 0.35,
      pace: 0.8,
      cut: "contact",
    };
    for (const scene of [full, early, exact, retimed]) {
      const take: AutoMovieMotionHumanPerformance = stage(scene);
      const sit: IAutoMovieMotionHumanSegment = take
        .segments("actor")
        .find(
          (segment: IAutoMovieMotionHumanSegment): boolean =>
            segment.id === "sit",
        )!;
      // Both standing entries bear on the authored ground at y = 0.
      const ratio: number = seat.at.y / height;
      // Hand-speed admission can stretch the descent while the hold stays fixed.
      const tempo: number = sit.context.tempo ?? 1;
      const descent: number = 2 * (1 + 0.6 * (1 - ratio)) * (tempo / scene.pace);
      const duration: number = descent + HOLD;
      const contact: number = scene.lead + 0.75 * descent;
      const end: number =
        scene.cut === "early"
          ? scene.lead + EARLY * duration
          : scene.cut === "contact"
            ? contact
            : scene.lead + duration;
      const response: number = scene.cut === "early" ? tapeSecond : contact;

      const clocks: readonly (readonly [
        name: string,
        actual: number,
        expected: number,
      ])[] = [
        ["sit.start", requireMotionValue(take.time({ of: "sit", event: "start" })), scene.lead],
        ["sit.end", requireMotionValue(take.time({ of: "sit", event: "end" })), end],
        [
          "response.start",
          requireMotionValue(take.time({ of: "response", event: "start" })),
          response,
        ],
        [
          "head-layer.onset",
          requireMotionValue(take.time({ of: "head-layer", event: "onset" })),
          response,
        ],
        ["recorded-cue.seatContact", requireMotionValue(take.time(TAPE)), tapeSecond],
      ];
      assert.ok(clocks.every(([, actual, expected]) => nclose(actual, expected, CLOCK)), `${scene.label} placed action, response, layer, and authored cue seconds ` +
          `(pace ${scene.pace}, tempo ${tempo}, ` +
          `segment origin ${sit.offset} s, planned duration ${sit.motion.end} s, ` +
          `expected duration ${duration} s)\n` +
          clocks
            .map(
              ([name, actual, expected]) =>
                `${name} got ${actual} s, expected ${expected} s`,
            )
            .join("\n"));
      const observed = captured.find((action) => action.name === "sit");
      assert.ok(observed !== undefined &&
          observed.name === "sit" &&
          nclose(observed.start, scene.lead, CLOCK) &&
          nclose(observed.end, end, CLOCK), scene.label + " layer observes the actual sitting interval");
      const actualEvents: IAutoMovieMotionHumanLayer.IAction["events"] =
        observed!.events;
      assert.deepStrictEqual(actualEvents.map((event: IAutoMovieScheduleCue): string => event.name), scene.cut === "early"
          ? []
          : scene.cut === "contact"
            ? ["commit", "seatContact"]
            : ["commit", "seatContact", "seated"], scene.label + " layer event order");

      const scheduled: IAutoMovieScheduleEntry = take.schedule.entries.find(
        (entry: IAutoMovieScheduleEntry): boolean => entry.index === sit.entry,
      )!;
      assert.deepStrictEqual(scheduled.events!.map(
          (event: IAutoMovieScheduleCue): string => event.name,
        ), ["commit", "seatContact", "seated"], scene.label + " storage still records all planned seat events");
      if (scene.cut === "contact") {
        // The placement the schedule records for this entry.
        const placements: IHumanActionEventPlacement[] = [];
        placements[sit.entry] = { entry: scheduled, motion: sit.motion, start: sit.offset };
        verifyCopies(sit, end, placements);
      }

      const chairPoint: IAutoMovieVector3 = requireMotionValue(take.site(
        "chair",
        "seat",
      )(end)).position;
      assert.ok(vclose(chairPoint, seat.at), scene.label + " fixed named chair surface");
      if (scene.cut === "early") {
        assert.ok(seatPoint(body, take, end - 0.000017).y > chairPoint.y + 0.045 &&
            nclose(requireMotionValue(take.time({ of: "sit" })), scene.lead, CLOCK) &&
            unplayed(take.time(SEAT), "seatContact"), "the early cut reaches neither the chair nor its contact cue");
      } else {
        const window: IAutoMovieMotionHumanContactWindow | undefined =
          sit.motion.contacts.find(
            (candidate: IAutoMovieMotionHumanContactWindow): boolean =>
              candidate.part === "seat",
          );
        const atContact: IAutoMovieVector3 = seatPoint(body, take, contact);
        assert.ok(seatPoint(body, take, scene.lead).y - atContact.y > 0.06 &&
            atContact.z < chairPoint.z &&
            atContact.z > chairPoint.z - seat.depth! &&
            window?.support.kind === "prop" &&
            window.support.subject === "chair" &&
            window.support.point === "seat" &&
            window.material !== undefined &&
            Math.abs(window.material.clearance) <= 0.01 &&
            nclose(sit.offset + window.start * sit.motion.end, contact, CLOCK), scene.label +
            " displayed lowering and fitted bearing on the actual chair");
        assert.ok(nclose(requireMotionValue(take.time(SEAT)), contact, CLOCK) &&
            nclose(requireMotionValue(take.time({ of: "sit" })), contact, CLOCK) &&
            nclose(actualEvents[1]!.time, contact, CLOCK), scene.label + " named, default, and layer contact seconds agree");
        if (scene.cut === "contact")
          assert.ok(unplayed(
              take.time({ of: "sit", event: "seated" }),
              "seated",
            ), scene.label + " later seated cue is abandoned");
      }

      const before: IAutoMovieQuaternion = headRotation(take, response - 0.03);
      const during: IAutoMovieQuaternion = headRotation(take, response + 0.22);
      const after: IAutoMovieQuaternion = headRotation(take, response + 0.34);
      assert.ok(AutoMovieEngineQuaternion.angle(before, during) > 0.2 &&
          qclose(before, after), scene.label + " scheduled head layer visibly applies only in its window");
      const samples: readonly number[] = [
        Math.max(0, end - 0.007),
        end,
        response + 0.1,
      ].sort((a: number, b: number): number => a - b);
      const forward: IReading[] = samples.map(
        (second: number): IReading => ({
          second,
          seat: seatPoint(body, take, second),
          head: headRotation(take, second),
        }),
      );
      for (const sample of forward.reverse()) {
        const offset: number = sample.second - response;
        assert.ok(vclose(seatPoint(body, take, sample.second), sample.seat) &&
            qclose(headRotation(take, sample.second), sample.head) &&
            nclose(requireMotionValue(take.time({ ...TAPE, offset })), tapeSecond + offset, CLOCK) &&
            (scene.cut === "early"
              ? unplayed(take.time({ ...SEAT, offset }), SEAT.event)
              : nclose(requireMotionValue(take.time({ ...SEAT, offset })), contact + offset, CLOCK)), scene.label + " reverse pose and cue at " + sample.second);
      }
    }

    for (const consumer of ["sync", "layer"] as const) {
      const refused = stage(early, consumer);
      assert.ok(refused.errors.some((finding) => abandoned(finding, "seatContact")),
        `${consumer} cannot begin at the unplayed seat contact`);
    }
  });
});
