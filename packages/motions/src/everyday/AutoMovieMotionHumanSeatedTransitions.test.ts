import assert from "node:assert/strict";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionHumanSit,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanSeatedTransitions,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import {
  ankleCrossFixture,
} from "../internal/test/motions/fixtures/ankleCrossFixture";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";

/**
 * Verify the seating rows' clocks, support transfers and cuts.
 *
 * Scenarios:
 *
 * 1. The chair accepts seat bearing at 1.5 s, settles at 2 s and holds for
 *    the default second. Both floor plants last through the action.
 * 2. The high seat accepts seat bearing at 1.84 s, settles at 2.3 s and
 *    holds for 0.5 s. The first floor release commits the mount, and
 *    bearing belongs to the carrier from contact through the hold.
 *
 */
describe("everyday seated transitions plan", () => {
  /** A negative release precedes seat motion and cannot publish a standing or shifted base. */
  test("reports the rejected release time before either seat transfer", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rise: AutoMovieMotionHumanSeatedTransitions.IRise = {
      seatOff: -0.25, standing: 1, seconds: 2,
    };
    const shift: AutoMovieMotionHumanSeatedTransitions.IShift = {
      by: 0.05, seatOff: -0.25, seatContact: 1, seconds: 2,
    };
    for (const planned of [
      AutoMovieMotionHumanSeatedTransitions.rise(motionActionContext(body, rise, { offset: 3 })),
      AutoMovieMotionHumanSeatedTransitions.shift(motionActionContext(body, shift, { offset: 3 })),
    ]) {
      assert.equal(planned.success, false);
      assert.equal(planned.value, null);
      const finding: IAutoMovieMotionError = readMotionFinding(planned);
      assert.deepEqual(
        [finding.kind, finding.axis, finding.value, finding.location?.filmTime],
        ["parameter", "phases[0].length", -0.25, 3],
      );
    }
  });

  /**
   * Verify admission at the seating rows' public boundary.
   *
   * Scenarios:
   *
   * 1. A seat turned 21 degrees refuses the standing entry on the seat axis.
   * 2. A requested lean on the same backless chair refuses on the back axis.
   * 3. A high seat two leg lengths away refuses for reach on the seat axis.
   *
   */
  async function checkRefusals(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const seat: IAutoMovieMotionHumanSeated.ISeat = ordinarySeat(body);
    const turned = AutoMovieMotionHumanSeatedTransitions.sit(
      motionActionContext(body, { seat: { ...seat, yaw: 21 } }),
    );
    assert.equal(turned.value, null);
    const outside = readMotionFinding(turned);
    assert.deepEqual([outside.kind, outside.path, outside.value], ["base", "seat", 21]);
    assert.deepEqual(outside.location?.point, seat.at);
    const withoutBack = AutoMovieMotionHumanSeatedTransitions.sit(
      motionActionContext<IAutoMovieMotionHumanSit.IParams>(body, { seat, back: "lean" }),
    );
    assert.equal(withoutBack.value, null);
    const unavailable = readMotionFinding(withoutBack);
    assert.deepEqual([unavailable.kind, unavailable.path], ["affordance", "back"]);
    const distant: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanSeatedTransitions.sitCarried(
          motionActionContext(body, {
            seat: {
              ...seat,
              at: {
                ...seat.at,
                y: seat.at.y * 1.25,
                z: -2 * (body.measure.thigh + body.measure.shank),
              },
            },
          }),
        ),
    );
    assert.deepEqual([distant.kind, distant.path], ["reach", "seat"]);
  }

  /** A chair at the body's popliteal height just behind the standing heels. */
  function ordinarySeat(
    body: IAutoMovieMotionHumanBody,
  ): IAutoMovieMotionHumanSeated.ISeat {
    return {
      at: {
        x: 0,
        y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
        z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
      },
      yaw: 0,
      depth: 0.45,
    };
  }

  test("upper-body overlays preserve seated and kneeling bearing contacts", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const performer: IAutoMovieMotionHumanPerformer = {
      subject: "actor", body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const seat: IAutoMovieMotionHumanSeated.ISeat = ordinarySeat(body);
    const actor = AutoMovieMotionHumanChain.subject(performer.subject);
    const bases: readonly (readonly [AutoMovieMotionHumanChain, string, IAutoMovieMotionHumanPreparedContact["part"]])[] = [
      [actor.play({ name: "sit", template: AutoMovieMotionHumanEveryday.sit, params: { seat, hold: 2 }, anchor: "base" }), "seated", "seat"],
      [actor.play({ name: "sit", template: AutoMovieMotionHumanSeatedTransitions.sit, params: { seat, hold: 2 }, anchor: "base" }), "seated", "seat"],
      [actor.play({ name: "kneel", template: AutoMovieMotionHumanEveryday.kneel, params: { kind: "one", hold: 2, rise: false }, anchor: "base" }), "settled", "rightLowerLeg"],
    ];
    for (const [base, settled, bearing] of bases) {
      const composition = base.over((overlay) => overlay
          .play({
            name: "look", template: AutoMovieMotionHumanEveryday.look,
            params: { target: { kind: "point", frame: "world", at: { x: 2, y: 1.5, z: 3 } }, recruit: "trunk", duration: 0.8 },
          })
          .sync({ of: "base", event: settled })
          .play({
            name: "headTilt", template: AutoMovieMotionHumanEveryday.headTilt,
            params: { degrees: 12, duration: 0.75 },
          }),
        ).node;
      const result = AutoMovieMotionHumanPerformance.prepare({
        seed: "upper-body-bearing-overlays", performers: [performer], composition,
      });
      assert.ok(result.success, JSON.stringify(result.value.errors));
      assert.deepEqual(result.value.overlays(performer.subject).map(({ name }) => name), ["look", "headTilt"]);
      const display = result.value.frame({ people: [{ subject: performer.subject, contacts: true }] });
      assert.ok(display.success && display.value !== null);
      const time: number = requireHumanValidation(result.value.time({ of: "base", event: settled }));
      for (const offset of [0.4, 1.2, 1.95]) {
        const active = display.value(time + offset).people[0]!.contacts!.active;
        assert.ok(active.some(({ window }) => window.contact.part === bearing));
      }
      assert.deepEqual(result.value.errors, []);
      const verdicts = AutoMovieMotionHumanVerdicts.read(result.value).findings;
      assert.deepEqual(verdicts.filter(({ check }) =>
        check === "floor" || check === "balance" || check === "skate",
      ), []);
    }
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Cut the actual seated and reseated events into the public look and gesture laws.
   * @evidence contracts/development/testing.md#independent-expectations The cut's cue fixes the successor's entry. The seat and both floor plants retain their bearing through the successor and the existing floor, balance and skate verdicts stay clear.
   */
  test("grounded seated cuts carry both feet and the seat into expressive successors", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const subject: string = "actor";
    const performer: IAutoMovieMotionHumanPerformer = {
      subject,
      body,
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const sitting = AutoMovieMotionHumanChain.subject(subject).play({
      name: "sit", template: AutoMovieMotionHumanSeatedTransitions.sit,
      params: { seat: ordinarySeat(body), hold: 1 }, anchor: "sit",
    });
    const shifting = sitting.play({
      name: "shift", template: AutoMovieMotionHumanSeatedTransitions.shift,
      params: { by: 0.05, seatOff: 0.16, seatContact: 0.71, seconds: 0.9 },
      anchor: "shift",
    });
    const cut = [
      ["sit", "seated", sitting.until({ type: "event", event: "seated" }).play({
        name: "look", anchor: "look", template: AutoMovieMotionHumanEveryday.look,
        params: { target: { kind: "point", frame: "world", at: { x: 2, y: 1.4, z: 3 } }, duration: 0.8 },
      })],
      ["shift", "seatContact", shifting.until({ type: "event", event: "seatContact" }).play({
        name: "gesture", anchor: "gesture", template: AutoMovieMotionHumanEveryday.gesture,
        params: { kind: "shrug", count: 1 },
      })],
    ] as const;
    for (const [anchor, event, chain] of cut) {
      const staged = AutoMovieMotionHumanPerformance.prepare({
        seed: "grounded seated expressive cuts",
        performers: [performer],
        composition: chain.node,
      });
      if (!staged.success) assert.fail(JSON.stringify(staged.errors));
      const take: AutoMovieMotionHumanPerformance = staged.value;
      const cutAt: number = requireHumanValidation(take.time({ of: anchor, event }));
      const last = take.segments(subject).at(-1)!;
      assert.equal(last.entryTime, cutAt);
      assert.equal(last.context.entry.base.kind, "seated");
      const result = take.frame({ people: [{ subject, contacts: true }] });
      if (!result.success) assert.fail(JSON.stringify(result.errors));
      for (const time of [cutAt, (cutAt + last.end) / 2, last.end]) {
        const contacts = result.value(time).people[0]!.contacts!.active;
        for (const part of ["seat", "leftFoot", "rightFoot"] as const)
          assert.ok(contacts.some(({ window }) => window.contact.part === part),
            `${anchor} at ${time} s after cut ${cutAt} lost ${part}`);
      }
      const verdicts = AutoMovieMotionHumanVerdicts.read(take).findings;
      assert.deepEqual(verdicts.filter(({ check }) =>
        check === "floor" || check === "balance" || check === "skate",
      ), []);
    }
  });

  test("a quiet seated hold carries subtle upper-body motion two seconds past the take", async () => {
    const body = await humanFixtureBody("m-average");
    const subject = "actor";
    const performance = AutoMovieMotionHumanPerformance.prepare({
      seed: "quiet seated carry", performers: [{ subject, body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
        proficiency: { type: "level", level: "trained" } }],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "sit", template: AutoMovieMotionHumanSeatedTransitions.sit,
        params: { seat: ordinarySeat(body) },
      }).node,
    });
    if (!performance.success) assert.fail(JSON.stringify(performance.errors));
    const { value: take } = performance;
    const read = take.bones(subject);
    const end = read(take.end);
    const later = read(take.end + 2);
    for (const part of ["hips", "leftFoot", "rightFoot"] as const)
      assert.deepEqual(later[AutoMovieEngineBoneIndex[part]], end[AutoMovieEngineBoneIndex[part]]);
    const head = AutoMovieEngineBoneIndex.head;
    const distance = AutoMovieEngineVector3.distance(end[head]!.worldPosition, later[head]!.worldPosition);
    assert.ok(0 < distance && distance < 0.01, `${distance} m`);
  });

  /** A seating row's input and expected seconds on the action clock. */
  interface ISeatingRow {
    name: string;
    template: typeof AutoMovieMotionHumanSeatedTransitions.sit;
    params: IAutoMovieMotionHumanSit.IParams;
    carrier?: IAutoMovieMotionHumanProp;
    end: number;
    contact: number;
    seated: number;
  }

  test("Verify the seating rows' clocks, support transfers and cuts", async () => {
    await checkRefusals();
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const chair: IAutoMovieMotionHumanSeated.ISeat = ordinarySeat(body);
    const floor: number = 0.5;
    const raised: IAutoMovieMotionHumanSeated.ISeat = {
      ...chair,
      at: { ...chair.at, y: chair.at.y + floor },
    };
    const raisedEntry: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      { seat: raised },
      {
        at: { x: 0, y: floor, z: 0 },
        supports: [
          {
            part: "leftFoot",
            kind: "plant",
            support: { kind: "ground", height: floor },
          },
          {
            part: "rightFoot",
            kind: "plant",
            support: { kind: "ground", height: floor },
          },
        ],
      },
    );
    assert.ok(
      nclose(
        requireMotionValue(AutoMovieMotionHumanBase.measureSit(raisedEntry, { seat: raised })).descent,
        2,
      ),
    );
    const carrier: IAutoMovieMotionHumanProp = {
      subject: "platform",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      motion(time: number): IAutoMovieRigidTransform {
        return { ...this.frame, position: { x: time * 0.005, y: 0, z: 0 } };
      },
    };
    const rows: readonly ISeatingRow[] = [
      {
        name: "chair",
        template: AutoMovieMotionHumanSeatedTransitions.sit,
        params: { seat: chair },
        end: 3,
        contact: 1.5,
        seated: 2,
      },
      {
        name: "high carrier",
        template: AutoMovieMotionHumanSeatedTransitions.sitCarried,
        params: {
          seat: {
            ...chair,
            at: { ...chair.at, y: chair.at.y * 1.25 },
            carrier: carrier.subject,
          },
          hold: 0.5,
        },
        carrier,
        end: 2.8,
        contact: 1.84,
        seated: 2.3,
      },
    ];

    for (const row of rows) {
      const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSit.IParams> =
        motionActionContext(body, row.params, {
          props: row.carrier === undefined ? [] : [row.carrier],
        });
      if (row.carrier === undefined) {
        const measured: IAutoMovieMotionHumanBase.ISitMeasure =
          requireMotionValue(AutoMovieMotionHumanBase.measureSit(context, row.params));
        assert.ok(
          nclose(measured.descent, row.seated),
          `chair's floor-relative descent: expected ${row.seated} s, received ${measured.descent} s`,
        );
      }
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(row.template(context));
      assert.ok(
        nclose(plan.end, row.end),
        `${row.name} duration: expected ${row.end} s, received ${plan.end} s`,
      );
      assert.equal(plan.decisive, "seatContact");
      assert.deepEqual(
        plan.events.map(({ name }): string => name),
        ["commit", "seatContact", "seated"],
      );
      const [commit, contact, seated] = plan.events;
      assert.ok(commit && contact && seated);
      assert.ok(nclose(contact.time, row.contact), `${row.name} seat contact`);
      assert.ok(nclose(seated.time, row.seated), `${row.name} settled`);
      assert.equal(plan.ends?.kind, "seated");
      assert.deepEqual(plan.interrupts.stand?.[0]?.window, {
        start: 0,
        end: "commit",
      });
      assert.deepEqual(plan.interrupts.rise?.[0]?.window, {
        start: "seatContact",
        end: 1,
      });
      assert.deepEqual(plan.interrupts.shift?.[0]?.window, {
        start: "seated",
        end: 1,
      });

      const bearing: IAutoMovieMotionHumanPreparedContact | undefined =
        plan.contacts.find(({ part }): boolean => part === "seat");
      assert.ok(bearing);
      assert.equal(bearing.kind, "seat");
      assert.ok(nclose(bearing.start, row.contact / row.end));
      assert.ok(nclose(bearing.end, 1));
      const floor: IAutoMovieMotionHumanPreparedContact[] = plan.contacts.filter(
        ({ kind, part, support }): boolean =>
          kind === "plant" &&
          (part === "leftFoot" || part === "rightFoot") &&
          support.kind === "ground",
      );
      if (row.carrier === undefined) {
        assert.equal(bearing.support.kind, "ground");
        assert.ok(nclose(commit.time, row.contact));
        assert.deepEqual(
          floor
            .map(({ part }): IAutoMovieMotionHumanPreparedContact["part"] => part)
            .sort((a, b): number => (a < b ? -1 : a > b ? 1 : 0)),
          ["leftFoot", "rightFoot"],
        );
        assert.ok(
          floor.every(
            ({ start, end }): boolean => nclose(start, 0) && nclose(end, 1),
          ),
        );
      } else {
        assert.ok(bearing.support.kind === "prop");
        assert.equal(bearing.support.subject, row.carrier.subject);
        assert.ok(commit.time < row.contact);
        assert.ok(
          floor.some(
            ({ start, end }): boolean =>
              nclose(start, 0) && nclose(end * row.end, commit.time),
          ),
        );
      }
    }
  });
});

describe("everyday seated transition outputs plan", () => {
  /**
   * Preserve authored cues and chair support for seated continuations.
   *
   * Scenarios:
   * 1. A rise releases the seat and opens the stand cut on its own clock.
   * 2. A shift keeps seat support and opens another rise at the reseat; a
   *    shift with no authored seconds takes them from the measured slide.
   * 3. An ankle cross keeps the seat and returns the lifted foot before a cut.
   * 4. A standing entry cannot use the grounded rise, and a hold cannot be negative.
   * 5. Three heel beats keep their cadence, the seat, and the two foot supports.
   */
  test("Preserve authored cues and chair support for seated continuations", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry = motionActionContext(body, {
      seat: {
        at: {
          x: 0,
          y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
          z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
        },
        yaw: 0,
        depth: 0.45,
      },
    });
    const sit: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanSeatedTransitions.sit(
      entry,
    ));
    assert.ok(sit.ends?.kind === "seated");
    const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, sit)(
      sit.end - 1e-6,
      [],
      undefined,
      entry.entry.posture,
    );
    const seated = {
      posture,
      base: sit.ends,
      supports: sit.contacts.filter(({ end }) => end === 1),
    };

    const rise: AutoMovieMotionHumanSeatedTransitions.IRise = {
      seatOff: 0.9,
      standing: 2.15,
      seconds: 2.5,
    };
    const raised: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanSeatedTransitions.rise(
      motionActionContext(body, rise, seated),
    ));
    assert.equal(raised.ends?.kind, "standing");
    assert.equal(raised.decisive, "standing");
    assert.equal(raised.end, rise.seconds);
    assert.equal(
      raised.events.find(({ name }) => name === "seatOff")?.time,
      rise.seatOff,
    );
    assert.equal(
      raised.events.find(({ name }) => name === "standing")?.time,
      rise.standing,
    );
    const released = raised.contacts.find(({ kind }) => kind === "seat");
    assert.ok(released && nclose(released.end * raised.end, rise.seatOff));
    assert.equal(raised.interrupts.stand?.[0]?.window.start, "standing");

    const shift: AutoMovieMotionHumanSeatedTransitions.IShift = {
      by: 0.05,
      seatOff: 0.16,
      seatContact: 0.71,
      seconds: 0.9,
    };
    const shiftContext = motionActionContext(body, shift, seated);
    const shifted: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanSeatedTransitions.shift(shiftContext));
    assert.equal(shifted.ends, shiftContext.entry.base);
    assert.equal(shifted.decisive, "seatContact");
    assert.equal(shifted.end, shift.seconds);
    assert.equal(
      shifted.events.find(({ name }) => name === "seatOff")?.time,
      shift.seatOff,
    );
    assert.equal(
      shifted.events.find(({ name }) => name === "seatContact")?.time,
      shift.seatContact,
    );
    const supported = shifted.contacts.find(({ kind }) => kind === "seat");
    assert.ok(supported?.start === 0 && supported.end === 1);
    assert.equal(shifted.interrupts.rise?.[0]?.window.start, "seatContact");

    const measured = motionActionContext(body, { by: 0.05 }, seated);
    const slide: IAutoMovieMotionHumanBase.IScootMeasure =
      requireMotionValue(AutoMovieMotionHumanBase.measureScoot(measured, { by: 0.05 }));
    const slid: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanSeatedTransitions.shift(measured));
    assert.ok(nclose(slid.end, slide.slide));
    assert.ok(
      nclose(
        slid.events.find(({ name }) => name === "seatOff")!.time,
        slide.slide * slide.seatOff,
      ),
    );
    assert.ok(
      nclose(
        slid.events.find(({ name }) => name === "seatContact")!.time,
        slide.slide * slide.seatContact,
      ),
    );

    const fixture = ankleCrossFixture();
    const crossSit = motionActionContext(fixture.body, {
      seat: fixture.seat,
      back: "slump" as const,
    });
    const crossSeat = requireMotionValue(AutoMovieMotionHumanSeatedTransitions.sit(crossSit));
    assert.ok(crossSeat.ends?.kind === "seated");
    const crossPosture = AutoMovieMotionHumanEvaluator.prepareRead(fixture.body, crossSeat)(
      crossSeat.end - 1e-6,
      [],
      undefined,
      crossSit.entry.posture,
    );
    const cross = motionActionContext(
      fixture.body,
      { hold: 0.5 },
      {
        base: crossSeat.ends,
        posture: crossPosture,
        supports: crossSeat.contacts.filter(({ end }) => end === 1),
        tempo: 1.25,
      },
    );
    const crossed: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanSeatedTransitions.crossAnkleOverKnee(cross));
    const contact: number = 0.85 * 1.25;
    const release: number = contact + 0.5;
    assert.ok(nclose(crossed.end, release + contact));
    assert.equal(crossed.ends, cross.entry.base);
    assert.equal(crossed.decisive, "ankleContact");
    assert.deepEqual(
      crossed.events.map(({ name }) => name),
      ["ankleContact", "ankleRelease", "footDown"],
    );
    assert.ok(nclose(crossed.events[0]!.time, contact));
    assert.ok(nclose(crossed.events[1]!.time, release));
    assert.ok(nclose(crossed.events[2]!.time, crossed.end));
    const bearing = crossed.contacts.find(
      ({ kind, part }) => kind === "bear" && part === "rightFoot",
    );
    assert.ok(
      bearing?.support.kind === "person" && bearing.support.bone === "leftUpperLeg",
    );
    assert.ok(nclose(bearing.start * crossed.end, contact));
    assert.ok(nclose(bearing.end * crossed.end, release));
    for (const part of ["seat", "leftFoot"] as const) {
      const kept = crossed.contacts.filter((window) => window.part === part);
      assert.equal(kept.length, 1);
      assert.ok(kept[0]?.start === 0 && kept[0].end === 1);
    }
    assert.ok(crossed.contacts.some(({ part, kind, end, support }) =>
      part === "rightFoot" && kind === "plant" && end === 1 && support.kind === "ground"));
    assert.equal(crossed.accepts?.sit?.[0]?.window.start, "seated");
    assert.equal(crossed.interrupts.rise?.[0]?.window.start, "footDown");

    assert.equal(
      readMotionFinding(
        AutoMovieMotionHumanSeatedTransitions.rise(motionActionContext(body, rise)),
      ).kind,
      "base",
    );
    assert.equal(
      readMotionFinding(
        AutoMovieMotionHumanSeatedTransitions.crossAnkleOverKnee({
          ...cross,
          params: { hold: -0.01 },
        }),
      ).path,
      "seconds",
    );

    const heel = motionActionContext(
      body,
      { side: "left", count: 3, cadence: 5, amplitude: 6 } as const,
      { ...seated, tempo: 1.25 },
    );
    const bounced = requireMotionValue(AutoMovieMotionHumanSeatedTransitions.seatedHeelBounce(heel));
    assert.equal(bounced.ends, heel.entry.base);
    assert.equal(bounced.decisive, "heelDown");
    assert.ok(nclose(bounced.end, 0.6));
    assert.deepEqual(
      bounced.events.map(({ name }) => name),
      ["heelPeak", "heelDown"],
    );
    assert.ok(nclose(bounced.events[0]!.time, 0.1));
    assert.ok(nclose(bounced.events[1]!.time, 0.6));
    const ball = bounced.contacts.find(
      ({ part, socket }) => part === "leftFoot" && socket === "ball",
    );
    assert.ok(ball?.start === 0 && ball.end === 1);
    for (const part of ["seat", "rightFoot"] as const) {
      const kept = bounced.contacts.find((window) => window.part === part);
      assert.ok(kept?.start === 0 && kept.end === 1);
    }
    assert.equal(bounced.interrupts.rise?.[0]?.window.start, "heelDown");
  });
});
